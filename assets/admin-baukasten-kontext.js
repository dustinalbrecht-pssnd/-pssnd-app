export const ADMIN_BUILDER_CHANNEL = 'eupdate-admin-baukasten';
export const ADMIN_BUILDER_PARAM = 'adminBaukasten';
export const ADMIN_BUILDER_STORAGE_KEY = 'eupdate_admin_builder_draft_v1';
export const STUDIO_BUILDER_PARAM = 'streamerBaukasten';
export const STUDIO_BUILDER_CHANNEL = 'eupdate-streamer-baukasten';

export const ADMIN_AUTHOR = {
  name: 'Eupdate_DE',
  logo: 'eupdate',
  image: new URL('./bilder/eupdate-profil.webp', import.meta.url).href,
};

function isBuilderFrame(param, paths) {
  if (window.parent === window || new URLSearchParams(location.search).get(param) !== '1') return false;
  try {
    const parent = window.parent.location;
    return parent.origin === location.origin && paths.some(path => parent.pathname === new URL(path, import.meta.url).pathname);
  } catch {
    return false;
  }
}

export const inAdminBuilder = isBuilderFrame(ADMIN_BUILDER_PARAM, ['../eupdate-admin.html']);
export const inStudioBuilder = isBuilderFrame(STUDIO_BUILDER_PARAM, ['../Studio', '../Studio/', '../Studio/index.html']);
export const inBuilderFrame = inAdminBuilder || inStudioBuilder;

export function notifyAdminBuilder(type, data = {}) {
  if (inBuilderFrame) window.parent.postMessage({
    channel: inAdminBuilder ? ADMIN_BUILDER_CHANNEL : STUDIO_BUILDER_CHANNEL, type, ...data,
  }, location.origin);
}
