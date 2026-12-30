# Email Access Password Setup (Google Apps Script)

GitHub Pages hosts static files only, so automatic email delivery uses a free Google Apps Script Web App bound to `ramana.vinod567@gmail.com`.

## 5-Minute Deployment Steps

1. Sign in to [script.google.com](https://script.google.com) with **ramana.vinod567@gmail.com**.
2. Click **New project** and replace the contents of `Code.gs` with the full script in [`Code.gs`](./Code.gs).
3. Click **Deploy → New deployment**.
4. Click the gear icon next to *Select type* and choose **Web app**:
   - **Description**: `Oil & Gas Calculators Access Mailer`
   - **Execute as**: `Me (ramana.vinod567@gmail.com)`
   - **Who has access**: `Anyone`
5. Click **Deploy**, authorize Gmail sending permissions when prompted, and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).
6. Open [`docs/access.js`](../access.js), paste that URL into `APPS_SCRIPT_URL`, commit, and push to `main`.

Once connected:
- Visitors must fill **Engineer Name**, **Email ID**, **Company / Asset Team**, **Field / Basin**, and **Well Name / ID**.
- Clicking **Generate Password** generates a 24-hour password and emails the visitor automatically with **ramana.vinod567@gmail.com** in **CC**.
- Entering that password unlocks the suite and persists unlock state in the visitor's browser until they click **Sign Out / Lock**.
