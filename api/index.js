process.env['VERCEL'] = process.env['VERCEL'] || '1';

let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = import('./_server.mjs').then((mod) => mod.app || mod.default);
  }
  return appPromise;
}

export default async function handler(req, res) {
  let app;
  try {
    app = await getApp();
  } catch (err) {
    appPromise = null;
    console.error('Failed to load M1NX STORE server bundle:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error:
          err instanceof Error
            ? `Server startup failed: ${err.message}`
            : 'Server startup failed.',
        code: err && typeof err === 'object' && 'code' in err ? err.code : undefined,
      })
    );
    return;
  }

  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    res.once('finish', finish);
    res.once('close', finish);

    try {
      app(req, res, (err) => {
        if (err && !res.headersSent) {
          console.error('Unhandled API error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Internal server error.',
            })
          );
        }
        finish();
      });
    } catch (err) {
      console.error('Synchronous API handler error:', err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            error: err instanceof Error ? err.message : 'Internal server error.',
          })
        );
      }
      finish();
    }
  });
}
