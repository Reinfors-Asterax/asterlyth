const SDK_SRC = '/sdk/asterlyth.js';
let sdkPromise = null;

export function preloadAstgatSdk() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (window.AsterlythVerify) return;
  if (document.querySelector(`link[rel="preload"][href="${SDK_SRC}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'script';
  link.href = SDK_SRC;
  document.head.appendChild(link);
}

export function loadAstgatSdk() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.AsterlythVerify) return Promise.resolve(window.AsterlythVerify);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-astgat-sdk="true"]');
    if (existing) {
      const state = existing.dataset.astgatSdkState;
      if (state === 'error') {
        existing.remove();
      } else if (state === 'loaded') {
        if (window.AsterlythVerify) {
          resolve(window.AsterlythVerify);
          return;
        }
        existing.remove();
      } else {
        const onLoad = () => {
          existing.dataset.astgatSdkState = 'loaded';
          if (window.AsterlythVerify) {
            resolve(window.AsterlythVerify);
          } else {
            sdkPromise = null;
            reject(new Error('Failed to load verification SDK'));
          }
        };
        const onError = () => {
          existing.dataset.astgatSdkState = 'error';
          sdkPromise = null;
          reject(new Error('Failed to load verification SDK'));
        };
        existing.addEventListener('load', onLoad, { once: true });
        existing.addEventListener('error', onError, { once: true });
        if (window.AsterlythVerify) {
          existing.removeEventListener('load', onLoad);
          existing.removeEventListener('error', onError);
          existing.dataset.astgatSdkState = 'loaded';
          resolve(window.AsterlythVerify);
        }
        return;
      }
    }

    const script = document.createElement('script');
    script.src = SDK_SRC;
    script.async = true;
    script.dataset.astgatSdk = 'true';
    script.dataset.astgatSdkState = 'loading';
    script.onload = () => {
      script.dataset.astgatSdkState = 'loaded';
      if (window.AsterlythVerify) {
        resolve(window.AsterlythVerify);
      } else {
        sdkPromise = null;
        reject(new Error('Failed to load verification SDK'));
      }
    };
    script.onerror = () => {
      script.dataset.astgatSdkState = 'error';
      sdkPromise = null;
      reject(new Error('Failed to load verification SDK'));
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
}
