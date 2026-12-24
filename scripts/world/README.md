Builds `public/art/world.json`. Borders come from Natural Earth (public domain), the version that follows India's official view: `ne_10m_admin_0_countries_ind.geojson` from github.com/nvkelso/natural-earth-vector. Choose the right version before launching in other countries.

In a scratch folder with that file: `python3 prep.py`, then `npx mapshaper w.json -proj natearth -simplify 3.2% weighted keep-shapes -clean -o w_s.json format=geojson precision=1000`, then `python3 build.py` (adjust its paths).
