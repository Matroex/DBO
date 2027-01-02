// Wspólna rezerwacja dla kreatora i serwera, także dla przyszłych planet podboju.
export const conquestMapPrefix='guild-conquest-';
export const isReservedConquestId=id=>typeof id==='string'&&id.startsWith(conquestMapPrefix);
