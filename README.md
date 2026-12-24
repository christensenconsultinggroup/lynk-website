# Lynk website

The main Lynk landing page. It holds the pricing, the narrated videos, the buy and download buttons, and a free demo of every app with sample data (`demo/supply`, `demo/books`, `demo/pharmacy`, `demo/clinic`, `demo/sign`), kept in step with the app repositories.

## The Lynk family

Every Lynk product is sold on the Lynk website: monthly through Lynk Cloud, or once as the desktop app.

| Repository | What it is |
|---|---|
| [lynk-website](https://github.com/christensenconsultinggroup/lynk-website) | Main landing page: pricing, videos, buy buttons, and free demos of every app (in `demo/`) |
| [lynk-supply](https://github.com/christensenconsultinggroup/lynk-supply) | Lynk Supply: inventory, quality and sales for wholesalers |
| [lynk-books](https://github.com/christensenconsultinggroup/lynk-books) | Lynk Books: accounting, payroll and tax |
| [lynk-clinic](https://github.com/christensenconsultinggroup/lynk-clinic) | Lynk Clinic: EMR for clinics |
| [lynk-pharmacy](https://github.com/christensenconsultinggroup/lynk-pharmacy) | Lynk Pharmacy: dispensing, inventory and front store |
| [lynk-sign](https://github.com/christensenconsultinggroup/lynk-sign) | Lynk Sign: electronic signatures |
| [lynk-desktop](https://github.com/christensenconsultinggroup/lynk-desktop) | Windows, Mac and Linux installers, one-time licence |

## DigitalOcean

This is a static site: `index.html` is at the top of the repository, with no build step. In DigitalOcean choose
**Create → App → GitHub**, pick this repository and branch `main`, and set it as a **Static Site** (output directory `/`).
Every push to `main` redeploys it.
