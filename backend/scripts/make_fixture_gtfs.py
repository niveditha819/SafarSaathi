"""Generate the small Namma Metro demo GTFS fixture feed in data/gtfs/fixture/."""

from pathlib import Path

OUT_DIR = Path(__file__).resolve().parents[2] / "data" / "gtfs" / "fixture"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    (OUT_DIR / "agency.txt").write_text(
        "agency_id,agency_name,agency_url,agency_timezone\n"
        "BMRCL,Namma Metro (Demo),https://english.bmrc.co.in,Asia/Kolkata\n",
        encoding="utf-8",
    )

    (OUT_DIR / "routes.txt").write_text(
        "route_id,agency_id,route_short_name,route_long_name,route_type\n"
        "PURPLE,BMRCL,Purple,Purple Line (demo),1\n",
        encoding="utf-8",
    )

    (OUT_DIR / "stops.txt").write_text(
        "stop_id,stop_name,stop_lat,stop_lon\n"
        "STN_HOME,Home station,12.9100,77.5030\n"
        "STN_DEST,Destination station,12.9330,77.6200\n",
        encoding="utf-8",
    )

    (OUT_DIR / "calendar.txt").write_text(
        "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n"
        "DAILY,1,1,1,1,1,1,1,20250101,20301231\n",
        encoding="utf-8",
    )

    trips_lines = ["route_id,service_id,trip_id,trip_headsign"]
    stop_times_lines = ["trip_id,arrival_time,departure_time,stop_id,stop_sequence"]

    idx = 0
    for hour in range(6, 23):
        for minute in (4, 14, 24, 34, 44, 54):
            if hour == 22 and minute > 4:
                continue
            idx += 1
            trip_id = f"T_{idx:03d}"
            trips_lines.append(f"PURPLE,DAILY,{trip_id},Destination station")

            dep_total = hour * 60 + minute
            arr_total = dep_total + 24
            dep_str = f"{dep_total // 60:02d}:{dep_total % 60:02d}:00"
            arr_str = f"{arr_total // 60:02d}:{arr_total % 60:02d}:00"

            stop_times_lines.append(f"{trip_id},{dep_str},{dep_str},STN_HOME,1")
            stop_times_lines.append(f"{trip_id},{arr_str},{arr_str},STN_DEST,2")

    # Add one post-midnight rollover trip (24:10:00) for rollover test coverage
    idx += 1
    trip_id = f"T_{idx:03d}"
    trips_lines.append(f"PURPLE,DAILY,{trip_id},Destination station")
    stop_times_lines.append(f"{trip_id},24:10:00,24:10:00,STN_HOME,1")
    stop_times_lines.append(f"{trip_id},24:34:00,24:34:00,STN_DEST,2")

    (OUT_DIR / "trips.txt").write_text("\n".join(trips_lines) + "\n", encoding="utf-8")
    (OUT_DIR / "stop_times.txt").write_text("\n".join(stop_times_lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
