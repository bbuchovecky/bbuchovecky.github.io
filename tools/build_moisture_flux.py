"""Build assets/moisture-flux.json, the data behind the home page header.

Usage (needs xarray, netCDF4, shapely and cartopy):

    python tools/build_moisture_flux.py <flux.nc> assets/moisture-flux.json

<flux.nc> is cesm2/CESM2-LE-1850-1880-F_u-F_v.nc from the Dryad dataset for
Buchovecky et al. (2026): the annual-mean, vertically integrated horizontal
moisture flux from the first CESM2 Large Ensemble member, 1850-1880. Any file
with F_u and F_v on a regular global lat/lon grid works.

The header only shows direction and relative strength, so the flux is stored as
signed bytes scaled by its largest component, without units.
"""
import base64
import json
import sys

import cartopy.io.shapereader as shapereader
import numpy as np
import xarray as xr
from shapely.geometry import box

LAT_MIN, LAT_MAX = -62, 80


def main(src, dst):
    flux = xr.open_dataset(src)[["F_u", "F_v"]].sel(lat=slice(LAT_MIN, LAT_MAX))
    u, v = flux.F_u.values, flux.F_v.values
    if not (np.isfinite(u).all() and np.isfinite(v).all()):
        raise SystemExit("flux has missing values")
    scale = max(np.abs(u).max(), np.abs(v).max())

    def pack(a):
        return base64.b64encode(np.rint(a / scale * 127).astype(np.int8).tobytes()).decode()

    # Natural Earth 110m coastlines (public domain), simplified.
    path = shapereader.natural_earth("110m", "physical", "coastline")
    window = box(-180, LAT_MIN, 180, LAT_MAX)
    coast = []
    for geom in shapereader.Reader(path).geometries():
        line = geom.intersection(window).simplify(0.3)
        for part in getattr(line, "geoms", [line]):
            if part.length > 4:  # degrees; skips the smallest islands
                coast.append([round(c, 1) for xy in part.coords for c in xy[:2]])

    lat, lon = flux.lat.values, flux.lon.values
    data = {
        "source": "CESM2 Large Ensemble member 1, 1850-1880 mean vertically integrated moisture flux",
        "nlat": len(lat),
        "nlon": len(lon),
        "lat0": round(float(lat[0]), 4),
        "dlat": round(float(lat[1] - lat[0]), 6),
        "lon0": float(lon[0]),
        "dlon": float(lon[1] - lon[0]),
        "u": pack(u),  # rows from south to north, each from lon0 eastward
        "v": pack(v),
        "coast": coast,  # each line is [lon, lat, lon, lat, ...]
    }
    with open(dst, "w") as f:
        json.dump(data, f, separators=(",", ":"))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
