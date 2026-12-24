# Lynk: Healthcare solutions (website)

Plain HTML, nothing to build. Pages:

| File | Page |
|---|---|
| index.html | Home: the four products, narrated demo videos, how they lynk, bundle deals, contact form |
| supply.html, books.html, pharmacy.html, clinic.html | One page per product: video with chapters, features, plans, bundles |
| download.html | Download page: cloud sign-in, desktop installers, phone install steps, free offline demos |
| demo/ | The five apps in demo mode (sample data in each visitor's browser). "Try it" buttons open these |
| downloads/ | Free offline demo zips (unzip, double-click index.html) |
| pricing.html | All plans by product, bundle deals, "build your bundle" calculator, add-ons |
| videos/ | Four narrated tours (MP4), captions (VTT) and poster images |
| assets/site.js | **Settings and prices**: edit the top of this file |
| assets/site.css | Styles |

## Before you upload

Open `assets/site.js` and change the lines at the top:

- `appUrl`: your Lynk Cloud address, e.g. `https://app.yourdomain.com`. "Start free trial" and "Sign in" go there.
- `supplyDemo` … `signDemo`: leave them as they are and "Try it" opens the demos that come with this website (demo/).
- `desktopUrl`: leave it to keep installers private (buttons go to desktop prices; buyers get a link by email), or paste a public GitHub release address.
- `email`: where the contact form sends to.
- Prices and bundle discounts are in `PRICES` and `BUNDLES` in the same file. Every page reads them from there.

**Bundle discounts on the website must match Stripe.** In Stripe, create a coupon for each bundle (for example "LYNKCARE15", 15% off, forever) and apply it to the customer's subscriptions when they take a bundle. Lynk Cloud's checkout does not yet apply bundle coupons by itself.

## Refresh the demos after changing an app

`bash scripts/copy-demos.sh /path/to/folder-with-the-five-apps` copies the apps into demo/ and rebuilds the zips in downloads/.

## Put it online (DigitalOcean)

Apps → Create App → GitHub → this repository → it is detected as a **Static Site**. Output directory: `/`. Add your domain under Settings → Domains.

## The videos

Recorded from the demo versions of the apps with sample data (fictional businesses and patients). The voice-over is computer-generated (Kokoro text-to-speech, Apache 2.0 licence). To use your own voice, record over the MP4s in any video editor; the captions file is in `videos/*.vtt`.
