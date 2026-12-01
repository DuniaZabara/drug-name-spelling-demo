# Detecting Misspelled Drug Names

A CS3703 Bachelor Seminar project by Dunia Zabara, University of Lübeck.

## What the app does

- **Explain** introduces the out-of-vocabulary problem and summarizes the paper’s results.
- **Explore** lets you search and filter 3,542 labeled medication names, including 754 misspellings.
- **Demonstrate** checks names against live RxNorm or a small sample dictionary. Try `simethacone` in live mode and `Xeljanz` in sample mode to illustrate a false alarm.

The app illustrates dictionary matching. BERTDrug and CharBERTDrug are the models evaluated in the paper. Their published scores appear in the Explain tab.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open <http://localhost:8000>. Live RxNorm lookup requires internet access. Enter medication names only, since live searches are sent to RxNav.

## Publish with GitHub Pages

Commit `index.html`, `demo.js`, `ltcdc.json`, and this README at the root of your main branch. In **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, and save.

## Sources and credits

The app was developed for Dunia Zabara’s seminar project with AI assistance.

- Lu J, McConeghy KW, Zullo AR, Chen J. *Detecting Misspelled Drug Names Using Transformer-Based Language Models: Model Development and External Validation*. JMIR Med Inform. 2026;14:e91151. [Paper](https://doi.org/10.2196/91151)
- [Authors’ repository](https://github.com/jchen-BUlab/NLP_misspelling_detect). The explorer is derived from the two reviewed LTCDC workbooks. It includes labeled drug-name entries and removes case-insensitive duplicates. These counts describe the app’s derived dataset.
- [National Library of Medicine RxNorm API](https://lhncbc.nlm.nih.gov/RxNav/APIs/RxNormAPIs.html).
