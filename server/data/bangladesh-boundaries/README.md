# Bangladesh administrative boundary data

These simplified GeoJSON files are bundled for the Bangladesh-specific map layer and are served locally by `/api/bangladesh/admin`.

| File | GeoBoundaries layer | Feature count | Represented vintage | Attribution / license |
|---|---|---:|---:|---|
| `divisions.geojson` | BGD ADM1 (`BGD-ADM1-32408957`) | 8 | 2015 | geoBoundaries; CC0 as listed in the layer metadata |
| `districts.geojson` | BGD ADM2 (`BGD-ADM2-16705992`) | 64 | 2020 | Bangladesh Bureau of Statistics (BBS) / OCHA ROAP lineage; CC BY 3.0 IGO |
| `upazilas.geojson` | BGD ADM3 (`BGD-ADM3-5055444`) | 544 | 2020 | BBS / OCHA ROAP lineage; CC BY 3.0 IGO |

Layer metadata and download information: [geoBoundaries Bangladesh ADM1](https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM1/), [ADM2](https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM2/), [ADM3](https://www.geoboundaries.org/api/current/gbOpen/BGD/). The map credits geoBoundaries and links to the [HDX Bangladesh boundaries dataset](https://data.humdata.org/dataset/geoboundaries-admin-boundaries-for-bangladesh).

Counts for administrative units vary between datasets and vintages because of differing treatment of upazilas, metropolitan thanas, and other units. The 544 ADM3 feature count shown by this map describes the bundled 2020 boundary layer; it is not presented as a reconciled current official upazila count. The bundled boundaries do not contain unit-level census attributes. Areas are calculated from the simplified geometry and are approximate; they may differ from official published area statistics.

The app also links the [BBS Census 2022 publication index](https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220) and the [BBS Statistical Yearbook 2025, Table 2.05](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-bbs/2026/5/28b3bbba-9e5c-47b9-8ec5-ebab10e19655.pdf). The 2022 adjusted national population total (169,828,911) is shown only as a national-level statistic, not allocated to mapped units.
