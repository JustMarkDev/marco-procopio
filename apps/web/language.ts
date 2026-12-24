const NOT_IT_OR_EN = "(?:[^,eEiI ][^,]*|[eE][^,nN][^,]*|[iI][^,tT][^,]*|[eEiI])";
export const ITALIAN = {
  type: "header",
  key: "accept-language",
  value: `(?: *${NOT_IT_OR_EN},)* *[iI][tT](?:[-;,].*)?`,
} as const;
export const PAGE = "/:path((?!api|_next|icon|apple-icon|opengraph-image|twitter-image)[^.]+)";
