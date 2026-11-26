export const themeKey = 'skorina-theme';

/** Inline script: applies a stored theme before the operator page paints. */
export const themeScript = `try{var t=localStorage.getItem('${themeKey}');if(t==='light'||t==='dark'){var d=document.documentElement;d.dataset.theme=t;d.style.colorScheme=t}}catch(e){}`;
