// Bosnian-style price for the premium plan: "3,99 KM".
export const km = (n: number): string => `${n.toFixed(2).replace('.', ',')} KM`
