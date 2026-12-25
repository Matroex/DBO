// Nowa karta w osobnym kontekście, z przechwytywaniem żądań włączonym przez cały czas jej życia.
// Playwright (1.56.1, Chromium) wyłącza przechwytywanie, gdy znika ostatnia trasa: po wyczerpaniu
// `{times:1}` albo po `unroute`. Żądanie, które strona wysyła dokładnie wtedy, zostaje w przeglądarce
// i nigdy nie dociera do serwera (w CI ok. 1 na 100). Trasa, która nic nie łapie, temu zapobiega.
// Jest na kontekście, więc obejmuje też karty otwarte przez stronę.
// Skutek uboczny: włączone przechwytywanie wyłącza cache HTTP, więc test nie sprawdzi w tej karcie cache'owania.
export async function isolatedPage(launched){
 const context=await launched.newContext();
 await context.route('**/__keep-interception',route=>route.abort());
 return context.newPage();
}
