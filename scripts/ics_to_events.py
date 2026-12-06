#!/usr/bin/env python3
"""Build data/events.js from the club's public Google Calendar feed.

Run by .github/workflows/sync-calendar.yml. Needs no packages beyond Python 3.9+.

    CALENDAR_ICS_URL=https://calendar.google.com/calendar/ical/<id>/public/basic.ics \
        python3 scripts/ics_to_events.py

Or, to test with a saved feed:   python3 scripts/ics_to_events.py path/to/basic.ics

How a calendar entry maps to the site:
    Title        -> the event title
    Location     -> the place line
    Description  -> lines that start with one of these labels are picked out,
                    everything else becomes the details text:
                        Kind: trip | meeting | shared      (default: trip)
                        Leader: Name <email@example.com>
                        Shared by: Name
                        Time: free text shown in place of the clock times
                        Note: a highlighted note, such as a date change
                        Link: https://...
Repeating calendar entries are not expanded: enter each date as its own event.
If the feed cannot be read or holds no events, data/events.js is left as it is.
"""
import json
import os
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

EASTERN = ZoneInfo("America/New_York")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "events.js")
KEEP_PAST_DAYS = 62  # the month view can still show last month
LABELS = {"kind": "kind", "leader": "leader", "shared by": "sharedBy", "time": "timeText",
          "note": "note", "link": "link"}


def unfold(text):
    """Join the continuation lines of an iCalendar file."""
    lines = []
    for raw in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        if raw[:1] in (" ", "\t") and lines:
            lines[-1] += raw[1:]
        else:
            lines.append(raw)
    return lines


def unescape(value):
    out, i = [], 0
    while i < len(value):
        ch = value[i]
        if ch == "\\" and i + 1 < len(value):
            nxt = value[i + 1]
            out.append("\n" if nxt in "nN" else nxt)
            i += 2
        else:
            out.append(ch)
            i += 1
    return "".join(out)


def strip_html(text):
    """Google sometimes stores descriptions as HTML."""
    text = re.sub(r"(?i)<br\s*/?>", "\n", text)
    text = re.sub(r"(?i)</p\s*>", "\n\n", text)
    # only real tags: "Leader: Name <email>" must keep its angle brackets
    text = re.sub(r"(?i)</?(?:p|br|b|i|u|a|span|div|ul|ol|li|strong|em|html-blob)(?:\s[^>]*)?/?>", "", text)
    for ent, ch in (("&amp;", "&"), ("&lt;", "<"), ("&gt;", ">"), ("&nbsp;", " "), ("&quot;", '"'), ("&#39;", "'")):
        text = text.replace(ent, ch)
    return text


def parse_when(params, value):
    """Return (wall-clock text, all_day) in Eastern time."""
    if "VALUE=DATE" in params or re.fullmatch(r"\d{8}", value):
        d = datetime.strptime(value[:8], "%Y%m%d").date()
        return d, True
    m = re.fullmatch(r"(\d{8}T\d{6})(Z?)", value)
    if not m:
        raise ValueError("unreadable date: " + value)
    dt = datetime.strptime(m.group(1), "%Y%m%dT%H%M%S")
    if m.group(2) == "Z":
        dt = dt.replace(tzinfo=timezone.utc).astimezone(EASTERN)
    else:
        tz = EASTERN
        tzid = re.search(r"TZID=([^;:]+)", params)
        if tzid:
            try:
                tz = ZoneInfo(tzid.group(1))
            except Exception:
                tz = EASTERN
        dt = dt.replace(tzinfo=tz).astimezone(EASTERN)
    return dt, False


def parse_events(text):
    events, cur = [], None
    for line in unfold(text):
        if line == "BEGIN:VEVENT":
            cur = {}
        elif line == "END:VEVENT":
            if cur is not None:
                events.append(cur)
            cur = None
        elif cur is not None and ":" in line:
            head, value = line.split(":", 1)
            name, _, params = head.partition(";")
            cur[name.upper()] = (params, value)
    return events


def build(raw, today):
    out = []
    for ev in raw:
        if ev.get("STATUS", ("", ""))[1].upper() == "CANCELLED":
            continue
        if "DTSTART" not in ev or "SUMMARY" not in ev:
            continue
        try:
            start, all_day = parse_when(*ev["DTSTART"])
            end, _ = parse_when(*ev["DTEND"]) if "DTEND" in ev else (start, all_day)
        except ValueError:
            continue
        if all_day:
            if end > start:
                end = end - timedelta(days=1)  # the feed's end date is the day after
            start_day, s, e = start, start.isoformat(), end.isoformat()
        else:
            start_day = start.date()
            s, e = start.strftime("%Y-%m-%dT%H:%M"), end.strftime("%Y-%m-%dT%H:%M")
        if start_day < today - timedelta(days=KEEP_PAST_DAYS):
            continue
        item = {"title": unescape(ev["SUMMARY"][1]).strip(), "start": s, "end": e, "kind": "trip"}
        if all_day:
            item["allDay"] = True
        place = unescape(ev.get("LOCATION", ("", ""))[1]).strip()
        if place:
            item["place"] = place
        details = []
        for line in strip_html(unescape(ev.get("DESCRIPTION", ("", ""))[1])).split("\n"):
            m = re.match(r"\s*([A-Za-z ]{3,10})\s*:\s*(.+)$", line)
            key = LABELS.get(m.group(1).strip().lower()) if m else None
            if not key:
                details.append(line.rstrip())
                continue
            value = m.group(2).strip()
            if key == "kind":
                value = value.lower()
                if value in ("trip", "meeting", "shared"):
                    item["kind"] = value
            elif key == "leader":
                lm = re.match(r"(.*?)\s*<([^>\s]+@[^>\s]+)>\s*$", value)
                if lm:
                    item["leader"], item["leaderEmail"] = lm.group(1).strip(), lm.group(2)
                else:
                    item["leader"] = value
            else:
                item[key] = value
        text = re.sub(r"\n{3,}", "\n\n", "\n".join(details)).strip()
        if text:
            item["details"] = text
        out.append(item)
    out.sort(key=lambda x: (x["start"], x["title"]))
    return out


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("CALENDAR_ICS_URL", "").strip()
    if not src:
        print("CALENDAR_ICS_URL is not set: leaving data/events.js as it is.")
        return 0
    try:
        if re.match(r"https://", src):
            with urllib.request.urlopen(src, timeout=30) as resp:
                text = resp.read().decode("utf-8", "replace")
        else:
            with open(src, encoding="utf-8") as fh:
                text = fh.read()
    except Exception as exc:  # network trouble must not blank the site
        print("Could not read the calendar feed (%s): leaving data/events.js as it is." % exc)
        return 0
    if "BEGIN:VCALENDAR" not in text:
        print("The feed is not a calendar file: leaving data/events.js as it is.")
        return 0
    events = build(parse_events(text), datetime.now(EASTERN).date())
    if not events:
        print("The feed holds no current events: leaving data/events.js as it is.")
        return 0
    body = json.dumps({"source": "google-calendar", "events": events}, ensure_ascii=False, indent=2)
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("// Written by scripts/ics_to_events.py from the club's Google Calendar. Do not edit by hand:\n"
                 "// change the calendar and this file follows.\n"
                 "window.MBC_EVENTS = " + body + ";\n")
    print("Wrote %d events to data/events.js" % len(events))
    return 0


if __name__ == "__main__":
    sys.exit(main())
