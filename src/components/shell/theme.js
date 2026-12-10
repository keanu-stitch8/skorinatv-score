export const themeKey = 'skorina-theme';

/**
 * Applies a stored operator theme before the page paints. Broadcast outputs keep their own look,
 * so /scoreboard, /score and /stats are skipped.
 */
export const themeScript = `try{if(!/^\\/(scoreboard|score|stats)(\\/|$)/.test(location.pathname)){var t=localStorage.getItem('${themeKey}');if(t==='light'||t==='dark'){var d=document.documentElement;d.dataset.theme=t;d.style.colorScheme=t}}}catch(e){}`;
