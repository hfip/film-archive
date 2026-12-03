#!/usr/bin/env bash
# Rebuild the film data and download any new posters.
set -e
cd "$(dirname "$0")"
python3 build_data.py
python3 fetch_posters.py
