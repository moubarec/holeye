# TODO

## Add a Content-Security-Policy header to the front

**Status:** the nginx file `deploy/nginx-csp.conf` is ready (report-only mode). Put it on the host, then follow the steps below. The policy below is the summary; the file is the source of truth.

### Why

The front has no CSP. The access and refresh tokens are in `localStorage`.
A script injected into a page could read them.
A CSP limits which scripts, styles and connections the browser allows.

### What to do

1. Set the policy as an HTTP response header on the host that serves the front.
   Do not use a `<meta>` tag. A `<meta>` tag does not support `frame-ancestors`
   or the report-only mode.
2. Start with the header `Content-Security-Policy-Report-Only`.
   Keep it for a few days. Read the browser console and the violation reports.
3. Fix the policy for each violation that is a legitimate use.
4. Switch to the header `Content-Security-Policy`.

### Proposed policy

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'sha256-<hash of the Angular inline script>' https://js.stripe.com;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: https:;
  connect-src 'self' https://api.holeye.com https://api.stripe.com;
  frame-src https://js.stripe.com https://hooks.stripe.com;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none'
```

### Notes

- The production build has one small inline script. Without its hash in `script-src`, the browser blocks it and the styles load late. The file `deploy/nginx-csp.conf` has the hash and the command to compute it again.
- `style-src` keeps `'unsafe-inline'`. Angular puts critical CSS inline in the HTML.
- `data:` in `img-src` is for the MFA QR code. The front generates it locally.
- The API URL comes from `environment.apiUrl`. Change `api.holeye.com` if the API host is different.
- Product images may come from another domain (media storage). Find the domain and add it to `img-src`.
- `hooks.stripe.com` is needed for the 3-D Secure frame.

### How to test

- Open the site with the policy active.
- Complete a card payment with 3-D Secure.
- Sign in, enable MFA, open the catalog and open the admin screens.
- Check that the browser console shows no CSP violation.
- Check that the page cannot load in an iframe on another site.
