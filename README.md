# MARKER-HF Risk Calculator (independent implementation)

**Version 1.1.0 (2026-12-05)** · https://jeonkh81.github.io/marker-hf-calculator/

An **unofficial, independent** browser implementation of the **MARKER-HF** heart failure risk score. Enter eight routine values and it shows the MARKER-HF score and the predicted mortality at **90 days** and at **1 year**.

> **This is not the official calculator.** MARKER-HF was developed by Adler, Greenberg, Yagil, Campagnari and colleagues. The official calculator from the model authors is at **https://marker-hf.ucsd.edu**. This project is not affiliated with or endorsed by the model authors.

> For research and as an aid to clinical judgment only. Not a diagnosis and not a medical device. Values are computed in your browser and are never sent anywhere.

<img src="docs/screenshot-mobile.png" width="300" alt="MARKER-HF calculator on a phone">

## Inputs

| Input | Unit | Accepted range |
|---|---|---|
| Diastolic blood pressure | mmHg | 20–120 |
| Creatinine | mg/dL | 0–25 |
| Blood urea nitrogen (BUN) | mg/dL | 0–160 |
| Hemoglobin | g/dL | 2–20 |
| White blood cell count | ×10³/µL | 0–40 |
| Platelets | ×10³/µL | 0–1500 |
| Albumin | g/dL | 0–6 |
| Red cell distribution width (RDW) | % | 10–30 |

The ranges are the ones enforced by the reference code (`pyMarker.py`). If a value is empty, not a number, or outside its range, nothing is calculated and the field is flagged with the reason.

## Outputs

- **MARKER-HF score** (theoretical range −1 to +1; higher means higher risk).
- **1-year mortality** and **90-day mortality**, shown as 1 − survival. The reference code (`mort.py`) returns survival probabilities ("1-mortality"); the survival values are also shown in small print.
- The calculator reports probabilities only and does not assign risk categories.

**Privacy.** Everything is computed in your browser. Nothing is stored or sent anywhere; there is no server and no analytics. After the first visit the page also works offline and can be added to a phone's home screen.

## The model

MARKER-HF is a mortality risk score for patients with heart failure, derived with a boosted decision tree algorithm from eight variables. According to the article abstract, it was derived in a cohort of 5822 hospitalized and ambulatory patients with heart failure, with an area under the ROC curve of 0.88, and 0.84 and 0.81 in two external validation populations.

The conversion from score to 90-day and 1-year survival follows the authors' reference code.

## Citation

Adler ED, Voors AA, Klein L, Macheret F, Braun OO, Urey MA, Zhu W, Sama I, Tadel M, Campagnari C, Greenberg B, Yagil A. Improving risk prediction in heart failure using machine learning. *Eur J Heart Fail.* 2020;22(1):139–147. [doi:10.1002/ejhf.1628](https://doi.org/10.1002/ejhf.1628) (PMID 31721391)

If you use MARKER-HF, please cite the article above. See also `CITATION.cff`.

## Source of the calculation

The score (`markerSum`, 200 terms), the entry ranges and the survival functions (`mort`) in `index.html` are translated mechanically from the authors' reference implementation:

- https://github.com/claudiocc1/MARKER-HF (`standalonePython/pyMarker.py`, `standalonePython/mort.py`, commit `b61d2be`), MIT License, Copyright (c) 2022 Claudio Campagnari.

JavaScript has no built-in error function, so `erf` (used by `scipy.special.erf` in the reference code) is implemented with a power series and a continued fraction; it agrees with SciPy to within 3×10⁻¹⁵.

## Use

- **Online:** https://jeonkh81.github.io/marker-hf-calculator/
- **Locally:** `index.html` is self-contained, so you can open it directly in a browser. To test the offline/home-screen features, serve the folder:

  ```
  python3 -m http.server 8000
  # then open http://localhost:8000/
  ```

## Files

| Path | Contents |
|---|---|
| `index.html` | The calculator (everything needed for the calculation is inside) |
| `manifest.webmanifest`, `sw.js`, `icons/` | Home-screen install and offline support |
| `assets/echo.jpg` | Background photograph (navy duotone) |
| `verify/` | Verification against the reference Python code, and the latest results |
| `docs/` | Screenshots |
| `LICENSE` | MIT License for this implementation, with the original MARKER-HF notice |

## Verification

```
node verify/verify.js                     # no dependencies

# optional: regenerate the reference values with the authors' own code
git clone https://github.com/claudiocc1/MARKER-HF verify/upstream
pip install scipy
python3 verify/make_reference.py
```

`verify/make_reference.py` runs the reference `pyMarker.py` and `mort.py` themselves. `verify/verify.js` then checks that:

1. the entry ranges in `index.html` are the ones in `pyMarker.py`;
2. the example input (diastolic BP 70, creatinine 1.2, BUN 25, hemoglobin 12.5, WBC 8, platelets 220, albumin 3.6, RDW 14.5) gives a score of −0.2422, as the reference code does;
3. 400 random inputs within the ranges, 100 boundary inputs (values exactly on the range limits and on the split thresholds of the score) and 40 extreme inputs (very high and very low scores, covering every branch of `mort.py`) agree with the reference code within 1×10⁻⁹, with no difference in any value as displayed on screen;
4. 16 inputs just outside the ranges are rejected by both;
5. `erf` agrees with `scipy.special.erf`.

Latest run: `verify/results.txt`.

Note on the reference code: `mort.py` calls `math.exp` without importing `math`, which is reached only for 1-year survival when the score is 0.45 or higher. `make_reference.py` supplies `math` so that branch runs as written; this calculator uses the same formula.

## Disclaimer

For research and as an aid to clinical judgment only. Not a diagnosis and not a medical device. Predictions apply to patients similar to the heart failure populations in which MARKER-HF was developed and validated. Always check results against the official calculator when in doubt.

## License

MIT License — see `LICENSE`. The file keeps the original MARKER-HF copyright and permission notice (Copyright (c) 2022 Claudio Campagnari) for the translated calculation.

Typeface: [Pretendard](https://github.com/orioncactus/pretendard) by Kil Hyung-jin, SIL Open Font License 1.1, loaded from jsDelivr. If it cannot be loaded the page uses the system font.

---

Web implementation: Ki-Hyun Jeon & Chang-Hwan Yoon, Seoul National University Bundang Hospital.  
<sub>Model © original authors (Adler et al., Eur J Heart Fail 2020). Unofficial; not affiliated with the model authors.</sub>
