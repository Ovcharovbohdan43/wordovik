export const THEME_STORAGE_KEY = "theme";

/**
 * Runs in <head> before first paint (rendered by the server layout, so React never creates it on
 * the client): applies the saved theme, or the OS preference, without a flash of the wrong colors.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()`;
