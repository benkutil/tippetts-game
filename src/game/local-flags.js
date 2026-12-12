export const PREVIEWS = ['off', 'peril'];

export function createLocalFlags(load = () => null, save = () => {}) {
  let preview = 'off';
  try {
    const stored = load();
    if (PREVIEWS.includes(stored)) preview = stored;
  } catch {
    // If local storage is unavailable, do not enable experimental content.
  }

  return {
    get preview() { return preview; },
    set(value) {
      if (!PREVIEWS.includes(value) || preview === value) return false;
      save(value);
      preview = value;
      return true;
    },
  };
}
