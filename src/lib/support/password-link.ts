/** The code is personal and works once: it goes to the person and is never kept in a history. */
export const passwordLink = (site: string, code: string) => `${site}/nova-senha?c=${code}`;
export const hidePasswordCode = (text: string) => (text.includes("/nova-senha?c=") ? text.replace(/(\/nova-senha\?c=)[A-Za-z0-9_%-]+/g, "$1[protegido]") : text);
