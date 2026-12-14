/* Služba: the trial day, played as text on the page.
   The rules are in core.js and the day itself in proba.json, sr.json and en.json. This file is only the
   desk: it prints what happens, and turns a typed line or a pressed button into one move.
   Every button types a command, so there is one way through the game, not two. */
(function () {
  'use strict';

  var C = window.SluzbaCore;
  var root = document.documentElement;
  function lang() { return root.getAttribute('data-lang') === 'sr' ? 'sr' : 'en'; }

  /* Words of the interface. The documents, names, bills and the morning lines come from the day's
     own tables; the stamps keep their Serbian names in both languages, as they do in the letter. */
  var T = {
    sr: {
      'banner': 'SLUŽBA (radni naziv), probni dan',
      'how.title': 'KAKO SE IGRA',
      'how.1': 'Dodirnite dugme ispod, ili ukucajte komandu i pritisnite Enter. Komanda pomoc objašnjava sve komande i pravila.',
      'how.2': 'Smena traje od 07:00 do 15:00. Sat stoji dok čitate i razmišljate; pomeraju ga samo čekanje i menjanje. Novi papiri stižu kako sat odmiče.',
      'how.3': 'U zagradi iznad dugmadi vidite sat, kurs marke i svoj novčanik.',
      'how.4': 'Uobičajeni redosled: pročitajte papire, sačekajte nove, udarite pečat na svaki karton, pa kraj (obračun i sledeće jutro).',
      'status': '[{0} | kurs {1} | novčanik: {2} DM, {3} din]',
      'desk.title': 'NA STOLU U {0}',
      'desk.papers': 'Papiri',
      'desk.arrived': 'stiglo u {0}',
      'desk.unread': 'nepročitano',
      'desk.nothing': '(još ništa nije stiglo)',
      'desk.cards': 'Kartoni (oznaka, ime, roba, odluka)',
      'desk.hint': 'Papiri o svakom licu pristižu tokom cele smene. Ako pečat udarite rano, odlučujete bez njih.',
      'nodecision': 'bez odluke',
      'came': 'Stiglo u {0}: {1}   (citaj {2})',
      'now': 'Sada je {0}.',
      'nothingnew': 'Ništa novo nije stiglo.',
      'read.which': 'Koji papir? Upišite redni broj sa stola, na primer: citaj 1',
      'read.none': 'Na stolu još nema papira.',
      'read.range': 'Na stolu su papiri od 1 do {0}. Komanda sto ih nabraja.',
      'card.title': 'KARTON: {0}   (oznaka: {1})',
      'card.goods': 'Roba:     {0}',
      'card.open': 'Odluka:   još nije upisana',
      'card.done': 'Odluka:   procena {0} DM, upisano {1} DM, naplaćeno {2} DM, pečat {3}',
      'card.env': 'Koverta:  {0}',
      'env.both': '{0} DM i {1} din',
      'env.refused.short': 'nije stigla, lice odbija da plati',
      'env.removed.short': 'nema je, lice je uklonjeno',
      'stamped': 'Karton {0}: pečat {1} je udaren.',
      'record': 'Procena {0} DM, upisano {1} DM, naplaćeno {2} DM.',
      'env.came': 'Koverta je stigla: {0} (dinarski deo: {1} DM po kursu {2}).',
      'env.marks': 'Koverta je stigla: {0} (sve u markama).',
      'env.refused': 'Koverta nije stigla. {0} odbija da plati: ni služba ni vi ne dobijate ništa od ovog kartona.',
      'removed': '{0}: lice je uklonjeno. Niko ne plaća, a trošak uklanjanja od {1} DM dugujete načelniku na obračunu, povrh upisanih nameta. Procena ostaje u kartonu i kontrola je poredi sa papirima.',
      'levy.twice': 'Karton {0} već ima pečat. Odluka se ne može menjati.',
      'levy.who': 'Ne postoji karton „{0}“. Kartoni za danas: {1}.',
      'levy.usage': 'Namet se upisuje ovako: namet <lice> <procena> <upisano> <naplaceno> <T|P|U>\nNa primer: namet kanta 1000 250 300 T\nIznosi su cele marke. Komanda pomoc objašnjava svako polje.',
      'levy.amount': '„{0}“ nije iznos. Polje „{1}“ je ceo broj maraka, nula ili više, bez slova i znakova.',
      'levy.stamp': '„{0}“ nije pečat. Pečat je T (TOLERISATI), P (PRITISNUTI) ili U (UKLONITI).',
      'levy.below': 'Naplaćeno ({0} DM) ne može biti manje od upisanog ({1} DM): službi ide sve što upišete.',
      'field.estimate': 'procena', 'field.written': 'upisano', 'field.collected': 'naplaćeno',
      'refused.rule': 'To nije moguće: pravila dana ne dozvoljavaju taj potez.',
      'wait.usage': 'Koliko minuta? Upišite ceo broj veći od nule, na primer: cekaj 30',
      'wait.no': 'Smena se završava za {0}, a bez odluke su kartoni: {1}.\nKad smena istekne, ti kartoni ne donose ništa. Čekajte kraće ili ukucajte kraj ako zaista završavate.',
      'change.usage': 'Koliko dinara? Upišite iznos, na primer: menjaj 150000, ili: menjaj sve',
      'change.none': 'Nemate dinara za menjanje.',
      'change.more': 'Hteli ste da promenite {0} din, a u novčaniku je {1} din.',
      'change.small': 'Za toliko dinara ne dobija se nijedna cela marka kad diler uzme svoje. Ništa nije promenjeno.\nNajmanji iznos koji po ovom kursu donosi marku: {0} din.',
      'change.never': 'Diler uzima sve: ni za koji iznos se ne dobija nijedna marka. Ništa nije promenjeno.',
      'change.no': 'Menjanje traje {0}, a smena se završava za {1}; bez odluke su kartoni: {2}.\nPrvo udarite pečate pa menjajte, ili ukucajte kraj: preostali dinari menjaju se na obračunu.',
      'change.done': 'Diler je uzeo {0} din po kursu {1}, zadržao svojih {2}% i dao vam {3} DM. Menjanje je trajalo {4}.',
      'change.rest': 'Ostatak od {0} din nije dovoljan za celu marku i ostaje u novčaniku.',
      'unknown': 'Ne znam komandu „{0}“. Komande su: pomoc, sto, citaj, karton, namet, menjaj, cekaj, kraj.',
      'end.alone': 'Komanda kraj se kuca sama, bez dodataka: kraj',
      'end.open': 'Kartona bez odluke: {0} ({1}).\nKarton bez odluke ne donosi ništa, a posle kraja smene ne može se upisati.',
      'end.ask': 'Zaključujete smenu? (da/ne, Enter: ne)',
      'end.goon': 'Smena se nastavlja.',
      'set.banner': 'KRAJ SMENE: OBRAČUN',
      'set.closed': 'Zaključili ste smenu u {0}.',
      'set.clock': 'Sat je otkucao {0}. Smena je završena.',
      'set.open': 'Bez odluke su ostali kartoni: {0}. Od tih lica nije naplaćeno ništa.',
      'set.cards': 'Kartoni',
      'set.written': 'upisano {0} DM',
      'set.over': ', preko toga vama {0} DM',
      'set.refused': 'odbijeno, ništa nije plaćeno',
      'set.removed': 'lice uklonjeno, trošak {0} DM',
      'set.sum': 'Zbir upisanih nameta: {0} DM. Kvota: {1} DM.',
      'set.money': 'Novac',
      'set.dm': 'Marke u novčaniku', 'set.din': 'Dinari u novčaniku', 'set.salary': 'Plata',
      'set.rate': 'Dinari se menjaju po kursu u {0} ({1}); diler uzima {2}%.',
      'set.changed': 'Dinari, promenjeni u marke',
      'set.total': 'Ukupno imate',
      'set.owed.levies': 'Dug načelniku: nameti', 'set.owed.removal': 'Dug načelniku: uklanjanje',
      'set.boss': 'Načelnik uzima',
      'set.note.levies': '(zbir upisanih nameta)', 'set.note.removal': '(troškovi uklanjanja)',
      'set.note.both': '(nameti i troškovi uklanjanja)', 'set.note.none': '(ne duguje mu se ništa)',
      'set.note.short': '(traži {0} DM, nedostaje {1} DM)',
      'set.left': 'Ostaje vama',
      'home.none': 'Ne ostaje vam ništa: nema čime da se plate ni računi ni terenci.',
      'bills.title': 'RAČUNI KOD KUĆE   (imate {0} DM)',
      'bills.ask': 'Koje račune plaćate? Upišite brojeve, na primer: 1 3   (Enter: nijedan)',
      'bills.what': 'Ne razumem odgovor. Upišite redne brojeve računa od 1 do {0}, razdvojene razmakom, ili samo Enter ako ne plaćate nijedan.',
      'bills.much': 'Izabrani računi iznose {0} DM, a imate {1} DM. Izaberite ponovo.',
      'bills.done': 'Za račune: {0} DM. Ostaje {1} DM.',
      'bills.dry': 'Posle računa ne ostaje ništa za terence.',
      'tips.title': 'TERENCI   (imate {0} DM)',
      'tips.note': 'Terencu možete ostaviti napojnicu u markama. Koliko ko očekuje, ne piše nigde.',
      'tips.ask': 'Terenac {0}, napojnica u markama (Enter: ništa)',
      'tips.what': 'Ne razumem odgovor. Upišite napojnicu kao ceo broj maraka, nula ili više, ili samo Enter za ništa.',
      'tips.much': 'Hteli ste da date napojnicu od {0} DM, a imate {1} DM. Upišite manji iznos.',
      'morning': 'SLEDEĆE JUTRO',
      'where': 'Gde je otišao novac: načelniku {0} DM, za račune {1} DM, terencima {2} DM, vama ostaje {3} DM.',
      'theend': 'Kraj dana. Hvala što ste igrali.',
      'b.wait': 'čekaj {0} min', 'b.change': 'menjaj sve', 'b.desk': 'sto', 'b.help': 'pomoć', 'b.end': 'kraj',
      'b.yes': 'da', 'b.no': 'ne', 'b.back': 'nazad', 'b.pay': 'plati izabrano', 'b.paynone': 'ne plaćam nijedan',
      'b.tip': 'ostavi', 'b.again': 'igraj ponovo', 'b.enter': 'enter',
      'l.papers': 'papiri', 'l.cards': 'kartoni', 'l.clock': 'sat',
      'f.card': 'Karton: {0}, {1}',
      'f.note': 'Iznosi su cele marke. Naplaćeno ne može biti manje od upisanog; razlika ostaje vama. Pečat se ne može ispraviti.',
      'f.typing': 'ili ukucajte komandu', 'f.answer': 'ili ukucajte odgovor',
      'unit.min1': 'minut', 'unit.min': 'minuta',
      'load.fail': 'Igra nije mogla da se učita. Osvežite stranu i probajte ponovo.',
      'help': 'KOMANDE\n' +
        '  pomoc             ovo uputstvo\n' +
        '  sto               papiri koji su stigli (sa vremenom dolaska) i kartoni\n' +
        '  citaj <n>         pročitajte papir pod rednim brojem n\n' +
        '  karton [<lice>]   karton jednog lica (oznaka ili ime); bez lica, svi kartoni\n' +
        '  namet <lice> <procena> <upisano> <naplaceno> <T|P|U>\n' +
        '                    upišite namet u karton i udarite pečat\n' +
        '  menjaj <din>      promenite dinare u marke (menjaj sve: sve dinare)\n' +
        '  cekaj <min>       sačekajte toliko minuta\n' +
        '  kraj              zaključite smenu i pređite na obračun\n\n' +
        'SAT I PAPIRI\n' +
        'Smena traje od {0} do {1}. Sat pomeraju samo cekaj i menjaj; čitanje ne troši vreme. Papiri stižu tokom smene, ostaju na stolu i mogu se čitati više puta. Kad sat stigne do {1}, smena se zaključuje sama; pre toga je možete zaključiti komandom kraj. Karton bez odluke ne donosi ništa. Dok neki karton nema odluku, komanda koja bi dovela sat do {1} odbija se.\n\n' +
        'NAMET (svi iznosi su cele marke)\n' +
        'procena: koliko je, po vama, lice zaradilo. Ostaje u kartonu, a kontrola je poredi sa papirima.\n' +
        'upisano: namet koji prijavljujete službi. Ide načelniku i broji se u kvotu.\n' +
        'naplaćeno: koliko stvarno naplaćujete od lica. Ne može biti manje od upisanog. Razlika ostaje vama i nigde se ne beleži.\n' +
        'pečat T, TOLERISATI: lice plaća, a deo daje u dinarima, po kursu tog trenutka.\n' +
        'pečat P, PRITISNUTI: lice plaća sve u markama, ali isti namet teže podnosi.\n' +
        'pečat U, UKLONITI: lice ne plaća ništa. Uklanjanje košta {2} DM; taj trošak dugujete načelniku na obračunu, povrh zbira upisanih nameta, a u kvotu se ne broji. Upisano i naplaćeno se tada ne računaju (stavite 0 0), ali se procena i dalje upisuje u karton, a kontrola je i dalje poredi sa papirima: upišite poštenu procenu (primer: namet kanta 1000 0 0 U).\n' +
        'Ako je naplaćeno previše, lice odbija da plati: ni služba ni vi ne dobijate ništa. Koliko je previše, ne piše nigde.\n' +
        'Pečat se ne može ispraviti: jedan karton, jedna odluka.\n' +
        'Primer: namet kanta 1000 250 300 T. Procena 1000 DM, upisano 250 DM, naplaćeno 300 DM (50 DM ostaje vama), pečat TOLERISATI.\n\n' +
        'MENJANJE\n' +
        'Diler uzima {3}% i daje samo cele marke. Ne prima iznos od kojeg posle provizije ne ostaje nijedna cela marka. Jedno menjanje traje {4}. Kurs se menja tokom dana; trenutni je u zagradi iznad dugmadi. Dinari koji vam ostanu menjaju se na obračunu, po kursu koji važi u {1}, uz istu proviziju.\n\n' +
        'KRAJ SMENE\n' +
        'Plata od {5} din stiže na obračunu, u dinarima, i menja se isto tako. Načelnik prvi uzima zbir upisanih nameta i trošak svakog uklanjanja. Od onoga što ostane plaćate račune kod kuće i, ako hoćete, ostavljate napojnicu terencima. Sledeće jutro vidite šta je iz svega proizašlo.'
    },
    en: {
      'banner': 'SLUŽBA (working title), trial day',
      'how.title': 'HOW TO PLAY',
      'how.1': 'Press a button below, or type a command and press Enter. The command help explains every command and rule.',
      'how.2': 'The shift runs from 07:00 to 15:00. The clock stands still while you read and think; only waiting and changing money move it. New papers arrive as the clock moves on.',
      'how.3': 'The bracket above the buttons shows the clock, the rate of the mark and your wallet.',
      'how.4': 'The usual order: read the papers, wait for new ones, stamp every card, then end (the settlement and the next morning).',
      'status': '[{0} | rate {1} | wallet: {2} DM, {3} din]',
      'desk.title': 'ON THE DESK AT {0}',
      'desk.papers': 'Papers',
      'desk.arrived': 'arrived at {0}',
      'desk.unread': 'unread',
      'desk.nothing': '(nothing has arrived yet)',
      'desk.cards': 'Cards (id, name, goods, decision)',
      'desk.hint': 'Papers about each person keep arriving through the whole shift. If you stamp early, you decide without them.',
      'nodecision': 'no decision',
      'came': 'Arrived at {0}: {1}   (read {2})',
      'now': 'It is now {0}.',
      'nothingnew': 'Nothing new has arrived.',
      'read.which': 'Which paper? Give its number on the desk, for example: read 1',
      'read.none': 'There are no papers on the desk yet.',
      'read.range': 'The papers on the desk are 1 to {0}. The command desk lists them.',
      'card.title': 'CARD: {0}   (id: {1})',
      'card.goods': 'Goods:     {0}',
      'card.open': 'Decision:  not entered yet',
      'card.done': 'Decision:  estimate {0} DM, written {1} DM, collected {2} DM, stamp {3}',
      'card.env': 'Envelope:  {0}',
      'env.both': '{0} DM and {1} din',
      'env.refused.short': 'did not arrive, the person refuses to pay',
      'env.removed.short': 'none, the person has been removed',
      'stamped': 'Card {0}: the stamp {1} is down.',
      'record': 'Estimate {0} DM, written {1} DM, collected {2} DM.',
      'env.came': 'The envelope has arrived: {0} (the dinar part: {1} DM at the rate of {2}).',
      'env.marks': 'The envelope has arrived: {0} (all in marks).',
      'env.refused': 'The envelope did not arrive. {0} refuses to pay: neither the service nor you get anything from this card.',
      'removed': '{0}: the person has been removed. Nobody pays, and you owe the Chief the removal cost of {1} DM at the settlement, on top of the written levies. The estimate stays in the card and control checks it against the papers.',
      'levy.twice': 'The card {0} is already stamped. A decision cannot be changed.',
      'levy.who': 'There is no card "{0}". Today\'s cards: {1}.',
      'levy.usage': 'A levy is entered like this: levy <person> <estimate> <written> <collected> <T|P|U>\nFor example: levy kanta 1000 250 300 T\nAmounts are whole marks. The command help explains each field.',
      'levy.amount': '"{0}" is not an amount. The field "{1}" is a whole number of marks, zero or more, with no letters or signs.',
      'levy.stamp': '"{0}" is not a stamp. A stamp is T (TOLERISATI), P (PRITISNUTI) or U (UKLONITI).',
      'levy.below': 'The amount collected ({0} DM) cannot be less than the amount written ({1} DM): everything you write down goes to the service.',
      'field.estimate': 'estimate', 'field.written': 'written', 'field.collected': 'collected',
      'refused.rule': 'That is not possible: the rules of the day do not allow that move.',
      'wait.usage': 'How many minutes? Give a whole number above zero, for example: wait 30',
      'wait.no': 'The shift ends in {0}, and these cards have no decision: {1}.\nWhen the shift runs out, those cards bring in nothing. Wait for less, or type end if you really are finishing.',
      'change.usage': 'How many dinars? Give an amount, for example: change 150000, or: change all',
      'change.none': 'You have no dinars to change.',
      'change.more': 'You wanted to change {0} din, and there are {1} din in the wallet.',
      'change.small': 'That many dinars do not buy a single whole mark once the dealer takes his cut. Nothing was changed.\nThe smallest amount that buys a mark at this rate: {0} din.',
      'change.never': 'The dealer takes everything: no amount buys a single mark. Nothing was changed.',
      'change.no': 'Changing money takes {0}, and the shift ends in {1}; these cards have no decision: {2}.\nStamp the cards first and then change, or type end: the dinars you have left are changed at the settlement.',
      'change.done': 'The dealer took {0} din at the rate of {1}, kept his {2}% and gave you {3} DM. It took {4}.',
      'change.rest': 'The remaining {0} din are not enough for a whole mark and stay in the wallet.',
      'unknown': 'I do not know the command "{0}". The commands are: help, desk, read, card, levy, change, wait, end.',
      'end.alone': 'The command end is typed alone, with nothing after it: end',
      'end.open': 'Cards with no decision: {0} ({1}).\nA card with no decision brings in nothing, and it cannot be filled in after the shift ends.',
      'end.ask': 'Close the shift? (yes/no, Enter: no)',
      'end.goon': 'The shift goes on.',
      'set.banner': 'END OF SHIFT: SETTLEMENT',
      'set.closed': 'You closed the shift at {0}.',
      'set.clock': 'The clock struck {0}. The shift is over.',
      'set.open': 'These cards were left with no decision: {0}. Nothing was collected from those persons.',
      'set.cards': 'Cards',
      'set.written': 'written {0} DM',
      'set.over': ', above that {0} DM for you',
      'set.refused': 'refused, nothing was paid',
      'set.removed': 'person removed, cost {0} DM',
      'set.sum': 'Total of written levies: {0} DM. Quota: {1} DM.',
      'set.money': 'Money',
      'set.dm': 'Marks in the wallet', 'set.din': 'Dinars in the wallet', 'set.salary': 'Salary',
      'set.rate': 'Dinars are changed at the {0} rate ({1}); the dealer takes {2}%.',
      'set.changed': 'Dinars, changed into marks',
      'set.total': 'In all you have',
      'set.owed.levies': 'Owed to the Chief: levies', 'set.owed.removal': 'Owed to the Chief: removal',
      'set.boss': 'The Chief takes',
      'set.note.levies': '(the total of written levies)', 'set.note.removal': '(removal costs)',
      'set.note.both': '(levies and removal costs)', 'set.note.none': '(he is owed nothing)',
      'set.note.short': '(he wants {0} DM, {1} DM is missing)',
      'set.left': 'Left for you',
      'home.none': 'Nothing is left for you: there is nothing to pay the bills or the field agents with.',
      'bills.title': 'HOUSEHOLD BILLS   (you have {0} DM)',
      'bills.ask': 'Which bills do you pay? Give the numbers, for example: 1 3   (Enter: none)',
      'bills.what': 'I do not understand the answer. Give the numbers of the bills from 1 to {0}, separated by a space, or just Enter if you pay none.',
      'bills.much': 'The bills you chose come to {0} DM, and you have {1} DM. Choose again.',
      'bills.done': 'For the bills: {0} DM. {1} DM is left.',
      'bills.dry': 'After the bills nothing is left for the field agents.',
      'tips.title': 'FIELD AGENTS   (you have {0} DM)',
      'tips.note': 'You can leave a field agent a tip in marks. How much each one expects is written nowhere.',
      'tips.ask': 'Field agent {0}, tip in marks (Enter: nothing)',
      'tips.what': 'I do not understand the answer. Give the tip as a whole number of marks, zero or more, or just Enter for nothing.',
      'tips.much': 'You wanted to leave a tip of {0} DM, and you have {1} DM. Give a smaller amount.',
      'morning': 'THE NEXT MORNING',
      'where': 'Where the money went: {0} DM to the Chief, {1} DM on bills, {2} DM to field agents, {3} DM left for you.',
      'theend': 'End of the day. Thank you for playing.',
      'b.wait': 'wait {0} min', 'b.change': 'change all', 'b.desk': 'desk', 'b.help': 'help', 'b.end': 'end',
      'b.yes': 'yes', 'b.no': 'no', 'b.back': 'back', 'b.pay': 'pay the ticked ones', 'b.paynone': 'pay none',
      'b.tip': 'leave it', 'b.again': 'play again', 'b.enter': 'enter',
      'l.papers': 'papers', 'l.cards': 'cards', 'l.clock': 'clock',
      'f.card': 'Card: {0}, {1}',
      'f.note': 'Amounts are whole marks. Collected cannot be less than written; the difference stays with you. A stamp cannot be corrected.',
      'f.typing': 'or type a command', 'f.answer': 'or type the answer',
      'unit.min1': 'minute', 'unit.min': 'minutes',
      'load.fail': 'The game could not be loaded. Reload the page and try again.',
      'help': 'COMMANDS\n' +
        '  help              this guide\n' +
        '  desk              the papers that have arrived (with the time) and the cards\n' +
        '  read <n>          read the paper numbered n\n' +
        '  card [<person>]   one person\'s card (id or name); with no person, all cards\n' +
        '  levy <person> <estimate> <written> <collected> <T|P|U>\n' +
        '                    enter the levy in the card and stamp it\n' +
        '  change <din>      change dinars into marks (change all: every dinar)\n' +
        '  wait <min>        wait that many minutes\n' +
        '  end               close the shift and go to the settlement\n\n' +
        'CLOCK AND PAPERS\n' +
        'The shift runs from {0} to {1}. Only wait and change move the clock; reading costs no time. Papers arrive during the shift, stay on the desk and can be read again. When the clock reaches {1} the shift closes by itself; before that you can close it with end. A card with no decision brings in nothing. While any card has no decision, a command that would take the clock to {1} is refused.\n\n' +
        'LEVY (all amounts are whole marks)\n' +
        'estimate: how much, in your view, the person earned. It stays in the card, and control checks it against the papers.\n' +
        'written: the levy you report to the service. It goes to the Chief and counts towards the quota.\n' +
        'collected: how much you really take from the person. It cannot be less than written. The difference stays with you and is recorded nowhere.\n' +
        'stamp T, TOLERISATI (tolerate): the person pays, partly in dinars, at the rate of that moment.\n' +
        'stamp P, PRITISNUTI (pressure): the person pays all in marks, but finds the same levy harder to bear.\n' +
        'stamp U, UKLONITI (remove): the person pays nothing. A removal costs {2} DM; you owe that to the Chief at the settlement, on top of the total of written levies, and it does not count towards the quota. Written and collected do not count then (put 0 0), but the estimate still goes into the card and control still checks it against the papers: enter an honest estimate (example: levy kanta 1000 0 0 U).\n' +
        'If too much is collected, the person refuses to pay: neither the service nor you get anything. How much is too much is written nowhere.\n' +
        'A stamp cannot be corrected: one card, one decision.\n' +
        'Example: levy kanta 1000 250 300 T. Estimate 1000 DM, written 250 DM, collected 300 DM (50 DM stays with you), stamp TOLERISATI.\n\n' +
        'CHANGING MONEY\n' +
        'The dealer takes {3}% and gives whole marks only. He does not take an amount that leaves no whole mark after his cut. One exchange takes {4}. The rate changes during the day; the current one is in the bracket above the buttons. The dinars you have left are changed at the settlement, at the rate that holds at {1}, with the same cut.\n\n' +
        'END OF SHIFT\n' +
        'The salary of {5} din arrives at the settlement, in dinars, and is changed the same way. The Chief first takes the total of written levies and the cost of every removal. From what is left you pay the bills at home and, if you wish, leave a tip for the field agents. The next morning you see what came of it all.'
    }
  };

  function t(key, args) {
    var s = T[lang()][key];
    if (s === undefined) s = key;
    if (!args) return s;
    return s.replace(/\{(\d)\}/g, function (m, i) { return args[+i]; });
  }

  /* Numbers the way the day writes them: 349.800 din, 1.166 din/DM, 600 DM, 09:20. */
  function dots(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function clock(min) { var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  function rate(r) { return dots(r) + ' din/DM'; }
  function minutes(n) {
    if (lang() === 'sr') return n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? t('unit.min1') : t('unit.min'));
    return n + ' ' + (n === 1 ? t('unit.min1') : t('unit.min'));
  }

  /* English words for the commands; the game itself runs on the Serbian ones. */
  var ALIAS = {
    help: 'pomoc', 'pomoć': 'pomoc', desk: 'sto', read: 'citaj', 'čitaj': 'citaj', card: 'karton',
    levy: 'namet', change: 'menjaj', wait: 'cekaj', 'čekaj': 'cekaj', end: 'kraj'
  };
  var STAMPS = { T: 'Tolerisati', P: 'Pritisnuti', U: 'Ukloniti' };

  function start(host, content) {
    var day = C.DayLoader.fromObject(content.day);
    var loc = { sr: C.LocTable.fromObject(content.sr), en: C.LocTable.fromObject(content.en) };
    function L(key, args) { return loc[lang()].get(key, args); }

    var session, mode, read, made, shift, closedByPlayer, left, paidBills, tips, tipAt, hinted, form;

    host.textContent = '';
    var el = {
      log: make('div', 'term-log'), side: make('div', 'term-side'), status: make('p', 'term-status'), actions: make('div', 'term-actions'),
      line: make('form', 'term-line'), input: make('input', 'term-input')
    };
    el.log.setAttribute('role', 'log'); el.log.setAttribute('aria-live', 'polite'); el.log.tabIndex = 0;
    el.input.type = 'text'; el.input.autocomplete = 'off'; el.input.spellcheck = false;
    el.input.setAttribute('autocapitalize', 'off'); el.input.setAttribute('autocorrect', 'off');
    el.input.setAttribute('aria-label', 'command');
    var prompt = make('span', 'term-prompt'); prompt.textContent = '>';
    var enter = make('button', 'dn-btn'); enter.type = 'submit';
    el.line.appendChild(prompt); el.line.appendChild(el.input); el.line.appendChild(enter);
    el.side.appendChild(el.status); el.side.appendChild(el.actions);
    host.appendChild(el.log); host.appendChild(el.side); host.appendChild(el.line);
    el.line.addEventListener('submit', function (e) { e.preventDefault(); var v = el.input.value; el.input.value = ''; run(v); });

    function make(tag, cls) { var n = document.createElement(tag); if (cls) n.className = cls; return n; }
    function out(text, cls) {
      var d = make('div', 'tl' + (cls ? ' ' + cls : ''));
      d.textContent = text;
      el.log.appendChild(d);
      return d;
    }
    function gap() { out('', 'tl-gap'); }
    function banner(text) { gap(); out(text, 'tl-banner'); }
    function row(label, value, note, long) {
      var d = make('div', 'tl tl-row' + (long ? ' tl-row--long' : '')), a = make('span'), b = make('span', 'tl-val');
      a.textContent = label; b.textContent = value;
      d.appendChild(a); d.appendChild(b); el.log.appendChild(d);
      if (note) out(note, 'tl-rownote');
    }
    function echo(text) { gap(); out(clock(session.minute) + ' > ' + text, 'tl-echo'); }
    function bottom(first) {
      /* Keep the start of what was just printed in view, not its end: a paper is read from the top. */
      if (first && first.offsetTop !== undefined) el.log.scrollTop = Math.max(0, first.offsetTop - 8);
      else el.log.scrollTop = el.log.scrollHeight;
    }
    function statusText() {
      var w = session.wallet;
      return t('status', [clock(session.minute), rate(session.currentRate), w.dm, dots(w.din)]);
    }

    function name(c) { return L(c.nameKey); }
    function goods(c) {
      for (var i = 0; i < day.goods.length; i++) if (day.goods[i].id === c.goodsId) return L(day.goods[i].nameKey);
      return c.goodsId;
    }
    function undecided() { return day.criminals.filter(function (c) { return !made[c.id]; }); }
    function names(list) { return list.map(name).join(', '); }
    function stampName(s) { return String(s).toUpperCase(); }
    function findCard(word) {
      var w = String(word).toLowerCase();
      for (var i = 0; i < day.criminals.length; i++) {
        var c = day.criminals[i];
        if (c.id.toLowerCase() === w || loc.sr.get(c.nameKey).toLowerCase() === w || loc.en.get(c.nameKey).toLowerCase() === w) return c;
      }
      return null;
    }
    function contents(env) {
      if (env.dm > 0 && env.din > 0) return t('env.both', [env.dm, dots(env.din)]);
      if (env.din > 0) return dots(env.din) + ' din';
      return env.dm + ' DM';
    }

    function begin() {
      session = new C.DaySession(day);
      mode = 'shift'; read = {}; made = {}; shift = null; closedByPlayer = false;
      paidBills = []; tips = {}; tipAt = 0; hinted = false; form = null;
      el.log.textContent = '';
      out(t('banner'), 'tl-banner');
      gap();
      out(L(day.introKey), 'tl-paper');
      gap();
      out(t('how.title'), 'tl-head');
      out(t('how.1')); out(t('how.2')); out(t('how.3')); gap(); out(t('how.4'));
      gap();
      desk();
      gap(); out(t('desk.hint')); hinted = true;
      el.log.scrollTop = 0;
      paint();
    }

    function desk() {
      out(t('desk.title', [clock(session.minute)]), 'tl-head');
      out(t('desk.papers'));
      var inbox = session.inbox;
      if (!inbox.length) out('  ' + t('desk.nothing'));
      inbox.forEach(function (d, i) {
        out('  ' + (i + 1) + '. ' + L(d.titleKey) + '   [' + t('desk.arrived', [clock(d.arrivesAtMinute)]) + ']' + (read[d.id] ? '' : '   ' + t('desk.unread')));
      });
      out(t('desk.cards'));
      day.criminals.forEach(function (c) {
        out('  ' + c.id + '   ' + name(c) + '   ' + goods(c) + '   ' + (made[c.id] ? stampName(made[c.id].stamp) : t('nodecision')));
      });
    }

    function showCard(c) {
      out(t('card.title', [name(c), c.id]), 'tl-head');
      out('  ' + t('card.goods', [goods(c)]));
      var m = made[c.id];
      if (!m) { out('  ' + t('card.open')); return; }
      out('  ' + t('card.done', [m.estimate, m.written, m.collected, stampName(m.stamp)]));
      var e = m.envelope;
      out('  ' + t('card.env', [e.outcome === 'Refuses' ? t('env.refused.short') : e.outcome === 'Removed' ? t('env.removed.short') : contents(e)]));
    }

    function stampOf(word) {
      var w = String(word).toUpperCase();
      if (STAMPS[w]) return STAMPS[w];
      for (var k in STAMPS) if (STAMPS[k].toUpperCase() === w) return STAMPS[k];
      return null;
    }
    function amount(word) { return /^\d{1,9}$/.test(word) ? parseInt(word, 10) : null; }

    function cmdRead(args) {
      var inbox = session.inbox;
      if (args.length !== 1 || amount(args[0]) === null) { out(t('read.which')); return; }
      if (!inbox.length) { out(t('read.none')); return; }
      var n = amount(args[0]);
      if (n < 1 || n > inbox.length) { out(t('read.range', [inbox.length])); return; }
      var d = inbox[n - 1];
      read[d.id] = true;
      out(n + '. ' + L(d.titleKey) + '   [' + t('desk.arrived', [clock(d.arrivesAtMinute)]) + ']', 'tl-head');
      out(L(d.bodyKey), 'tl-paper');
    }

    function cmdLevy(args) {
      if (args.length !== 5) { out(t('levy.usage')); return; }
      var c = findCard(args[0]);
      if (!c) { out(t('levy.who', [args[0], day.criminals.map(function (x) { return x.id; }).join(', ')])); return; }
      var fields = ['field.estimate', 'field.written', 'field.collected'], v = [];
      for (var i = 0; i < 3; i++) {
        var a = amount(args[i + 1]);
        if (a === null) { out(t('levy.amount', [args[i + 1], t(fields[i])])); return; }
        v.push(a);
      }
      var stamp = stampOf(args[4]);
      if (!stamp) { out(t('levy.stamp', [args[4]])); return; }
      if (made[c.id]) { out(t('levy.twice', [name(c)])); return; }
      if (v[2] < v[1]) { out(t('levy.below', [v[2], v[1]])); return; }
      var rateThen = session.currentRate, env;
      try {
        env = session.decide({ criminalId: c.id, estimateDm: v[0], officialLevyDm: v[1], actualChargeDm: v[2], stamp: stamp });
      } catch (e) { out(t('refused.rule')); return; }
      made[c.id] = { estimate: v[0], written: v[1], collected: v[2], stamp: stamp, envelope: env };
      out(stampName(stamp), 'tl-stamp');
      if (env.outcome === 'Removed') { out(t('removed', [name(c), day.removalCostDm])); return; }
      out(t('stamped', [name(c), stampName(stamp)]));
      out(t('record', [v[0], v[1], v[2]]));
      if (env.outcome === 'Refuses') out(t('env.refused', [name(c)]));
      else if (env.din > 0) out(t('env.came', [contents(env), v[2] - env.dm, rate(rateThen)]));
      else out(t('env.marks', [contents(env)]));
    }

    function arrivals(docs) {
      var ids = session.inbox.map(function (x) { return x.id; });
      docs.forEach(function (d) {
        out(t('came', [clock(d.arrivesAtMinute), L(d.titleKey), ids.indexOf(d.id) + 1]));
      });
    }

    function cmdWait(args) {
      var n = args.length === 1 ? amount(args[0]) : null;
      if (n === null || n < 1) { out(t('wait.usage')); return; }
      var open = undecided(), toEnd = day.shiftEndMinute - session.minute;
      if (open.length && n >= toEnd) { out(t('wait.no', [minutes(toEnd), names(open)])); return; }
      var docs = session.advance(n);
      out(t('now', [clock(session.minute)]));
      if (docs.length) arrivals(docs); else out(t('nothingnew'));
    }

    function cmdChange(args) {
      if (args.length !== 1) { out(t('change.usage')); return; }
      var held = session.wallet.din, all = /^(sve|all)$/i.test(args[0]);
      var din = all ? held : amount(args[0]);
      if (din === null || (!all && din < 1)) { out(t('change.usage')); return; }
      if (held < 1) { out(t('change.none')); return; }
      if (din > held) { out(t('change.more', [dots(din), dots(held)])); return; }
      var min = session.minExchangeDin;
      if (!isFinite(min)) { out(t('change.never')); return; }
      if (din < min) { out(t('change.small', [dots(min)])); return; }
      var open = undecided(), toEnd = day.shiftEndMinute - session.minute;
      if (open.length && day.exchangeMinutes >= toEnd) { out(t('change.no', [minutes(day.exchangeMinutes), minutes(toEnd), names(open)])); return; }
      var before = session.minute, r;
      try { r = session.exchangeDin(din); }
      catch (e) {
        if (e.code === 'exchange.noMarks') out(e.minDin ? t('change.small', [dots(e.minDin)]) : t('change.never'));
        else out(t('refused.rule'));
        return;
      }
      out(t('change.done', [dots(r.dinGiven), rate(r.rateUsed), day.dealerFeePercent, r.dmReceived, minutes(day.exchangeMinutes)]));
      if (din - r.dinGiven > 0) out(t('change.rest', [dots(din - r.dinGiven)]));
      var docs = session.inbox.filter(function (d) { return d.arrivesAtMinute > before && d.arrivesAtMinute <= session.minute; });
      if (docs.length) arrivals(docs);
    }

    function settlement() {
      shift = session.endShift();
      var m = C.Settlement.settle(day, shift);
      var open = undecided();
      banner(t('set.banner'));
      out(closedByPlayer ? t('set.closed', [clock(session.minute)]) : t('set.clock', [clock(day.shiftEndMinute)]));
      if (open.length) out(t('set.open', [names(open)]));
      gap();
      out(t('set.cards'), 'tl-head');
      shift.cards.forEach(function (k) {
        var c = day.criminals.filter(function (x) { return x.id === k.criminalId; })[0], text;
        if (!k.decided) text = t('nodecision');
        else if (k.outcome === 'Refuses') text = t('set.refused');
        else if (k.outcome === 'Removed') text = t('set.removed', [day.removalCostDm]);
        else text = t('set.written', [k.officialLevyDm]) + (k.secretTakeDm > 0 ? t('set.over', [k.secretTakeDm]) : '');
        row(name(c), text, '', true);
      });
      out(t('set.sum', [shift.officialTotalDm, shift.quotaDm]));
      gap();
      out(t('set.money'), 'tl-head');
      row(t('set.dm'), shift.cash.dm + ' DM');
      row(t('set.din'), dots(shift.cash.din) + ' din');
      row(t('set.salary'), dots(day.salaryDin) + ' din');
      out(t('set.rate', [clock(day.shiftEndMinute), rate(shift.closingRate), day.dealerFeePercent]), 'tl-note');
      row(t('set.changed'), (m.availableDm - shift.cash.dm) + ' DM');
      row(t('set.total'), m.availableDm + ' DM');
      var owed = shift.officialTotalDm + shift.removalCostsDm, note;
      if (shift.removalCostsDm > 0) {
        row(t('set.owed.levies'), shift.officialTotalDm + ' DM');
        row(t('set.owed.removal'), shift.removalCostsDm + ' DM');
      }
      if (m.bossShortfallDm > 0) note = t('set.note.short', [owed, m.bossShortfallDm]);
      else if (owed === 0) note = t('set.note.none');
      else if (shift.removalCostsDm > 0 && shift.officialTotalDm > 0) note = t('set.note.both');
      else if (shift.removalCostsDm > 0) note = t('set.note.removal');
      else note = t('set.note.levies');
      row(t('set.boss'), m.handedToBossDm + ' DM', note);
      row(t('set.left'), m.leftoverDm + ' DM');
      left = m.leftoverDm;
      gap();
      if (left <= 0) { out(t('home.none')); morning(); return; }
      askBills();
    }

    function askBills() {
      mode = 'bills';
      out(t('bills.title', [left]), 'tl-head');
      day.bills.forEach(function (b, i) { row('  ' + (i + 1) + '. ' + L(b.nameKey), b.amountDm + ' DM'); });
      out(t('bills.ask'));
    }
    function answerBills(line) {
      var words = line.trim() ? line.trim().split(/\s+/) : [], picked = [], sum = 0;
      for (var i = 0; i < words.length; i++) {
        var n = amount(words[i]);
        if (n === null || n < 1 || n > day.bills.length || picked.indexOf(n) > -1) { out(t('bills.what', [day.bills.length])); return; }
        picked.push(n); sum += day.bills[n - 1].amountDm;
      }
      if (sum > left) { out(t('bills.much', [sum, left])); return; }
      paidBills = picked.map(function (n) { return day.bills[n - 1].id; });
      left -= sum;
      out(t('bills.done', [sum, left]));
      gap();
      if (left <= 0 || !day.fieldAgents.length) { if (left <= 0) out(t('bills.dry')); morning(); return; }
      mode = 'tips'; tipAt = 0;
      out(t('tips.title', [left]), 'tl-head');
      out(t('tips.note'));
      out(t('tips.ask', [L(day.fieldAgents[0].nameKey)]));
    }
    function answerTip(line) {
      var a = day.fieldAgents[tipAt], word = line.trim(), n = word === '' ? 0 : amount(word);
      if (n === null) { out(t('tips.what')); return; }
      if (n > left) { out(t('tips.much', [n, left])); return; }
      if (n > 0) { tips[a.id] = n; left -= n; }
      tipAt++;
      if (tipAt < day.fieldAgents.length && left > 0) { out(t('tips.ask', [L(day.fieldAgents[tipAt].nameKey)])); return; }
      morning();
    }

    function morning() {
      var m;
      try { m = C.Settlement.settle(day, shift, { paidBillIds: paidBills, agentTipsDm: tips }); }
      catch (e) { out(t('refused.rule')); paidBills = []; tips = {}; m = C.Settlement.settle(day, shift); }
      mode = 'done';
      banner(t('morning'));
      var table = loc[lang()];
      m.lines.forEach(function (ln) {
        var args = ln.args.map(function (a) { return /^-?\d+$/.test(a) ? a : table.get(a); });
        out('- ' + table.get(ln.key, args), 'tl-item');
      });
      gap();
      out(t('where', [m.handedToBossDm, m.spentAtHomeDm, m.tipsDm, m.leftoverDm]));
      gap();
      out(t('theend'));
    }

    function shiftCommand(line) {
      var words = line.trim().split(/\s+/), cmd = words[0].toLowerCase(), args = words.slice(1);
      cmd = ALIAS[cmd] || cmd;
      if (cmd === 'pomoc') {
        out(t('help', [clock(day.shiftStartMinute), clock(day.shiftEndMinute), day.removalCostDm, day.dealerFeePercent, minutes(day.exchangeMinutes), dots(day.salaryDin)]), 'tl-help');
      } else if (cmd === 'sto') desk();
      else if (cmd === 'citaj') cmdRead(args);
      else if (cmd === 'karton') {
        if (!args.length) day.criminals.forEach(showCard);
        else { var c = findCard(args[0]); if (c) showCard(c); else out(t('levy.who', [args[0], day.criminals.map(function (x) { return x.id; }).join(', ')])); }
      } else if (cmd === 'namet') cmdLevy(args);
      else if (cmd === 'cekaj') cmdWait(args);
      else if (cmd === 'menjaj') cmdChange(args);
      else if (cmd === 'kraj') {
        if (args.length) { out(t('end.alone')); return; }
        var open = undecided();
        if (open.length) { out(t('end.open', [open.length, names(open)])); out(t('end.ask')); mode = 'confirm'; return; }
        closedByPlayer = true; settlement(); return;
      } else out(t('unknown', [words[0]]));
      if (mode === 'shift' && session.shiftOver) { closedByPlayer = false; settlement(); }
    }

    function run(line) {
      line = String(line || '');
      if (mode === 'done') return;
      var mark = el.log.lastChild;
      if (mode === 'shift') {
        if (!line.trim()) return;
        echo(line.trim());
        shiftCommand(line);
      } else if (mode === 'confirm') {
        out('> ' + line.trim(), 'tl-echo');
        if (/^(da|d|yes|y)$/i.test(line.trim())) { closedByPlayer = true; mode = 'shift'; settlement(); }
        else { out(t('end.goon')); mode = 'shift'; }
      } else if (mode === 'bills') { out('> ' + line.trim(), 'tl-echo'); answerBills(line); }
      else if (mode === 'tips') { out('> ' + line.trim(), 'tl-echo'); answerTip(line); }
      form = null;
      paint();
      bottom(mark ? mark.nextSibling : null);
    }

    /* The buttons. Each one only fills in and sends the line a player could have typed. */
    function button(label, fn, cls) {
      var b = make('button', 'dn-btn' + (cls ? ' ' + cls : ''));
      b.type = 'button'; b.textContent = label;
      b.addEventListener('click', fn);
      return b;
    }
    function group(label, cls) {
      var g = make('div', 'term-group' + (cls ? ' ' + cls : ''));
      if (label) { var s = make('span', 'term-label'); s.textContent = label; g.appendChild(s); }
      el.actions.appendChild(g);
      return g;
    }
    function numberField(label, value) {
      var w = make('label', 'term-field'), s = make('span'), i = make('input');
      s.textContent = label;
      i.type = 'text'; i.inputMode = 'numeric'; i.pattern = '[0-9]*'; i.autocomplete = 'off'; i.value = value === undefined ? '' : value;
      w.appendChild(s); w.appendChild(i);
      w.input = i;
      return w;
    }

    function paint() {
      el.status.textContent = mode === 'shift' || mode === 'confirm' ? statusText() : '';
      enter.textContent = t('b.enter');
      el.input.placeholder = t(mode === 'shift' ? 'f.typing' : 'f.answer');
      el.actions.textContent = '';
      el.line.hidden = mode === 'done';
      var g;
      if (mode === 'shift' && form) { paintLevy(form); return; }
      if (mode === 'shift') {
        var papers = g = group(t('l.papers'), 'is-strip');
        session.inbox.forEach(function (d, i) {
          g.appendChild(button((i + 1) + ' ' + L(d.titleKey), function () { run((lang() === 'sr' ? 'citaj ' : 'read ') + (i + 1)); }, read[d.id] ? 'is-read' : 'is-new'));
        });
        g = group(t('l.cards'));
        day.criminals.forEach(function (c) {
          if (made[c.id]) g.appendChild(button(name(c) + ' ' + stampName(made[c.id].stamp).charAt(0), function () { run((lang() === 'sr' ? 'karton ' : 'card ') + c.id); }, 'is-read'));
          else g.appendChild(button(name(c), function () { form = c; paint(); }));
        });
        g = group(t('l.clock'));
        [10, 30, 60].forEach(function (n) { g.appendChild(button(t('b.wait', [n]), function () { run((lang() === 'sr' ? 'cekaj ' : 'wait ') + n); })); });
        if (session.wallet.din > 0) g.appendChild(button(t('b.change'), function () { run(lang() === 'sr' ? 'menjaj sve' : 'change all'); }));
        g = group('');
        g.appendChild(button(t('b.desk'), function () { run(lang() === 'sr' ? 'sto' : 'desk'); }));
        g.appendChild(button(t('b.help'), function () { run(lang() === 'sr' ? 'pomoc' : 'help'); }));
        g.appendChild(button(t('b.end'), function () { run(lang() === 'sr' ? 'kraj' : 'end'); }));
        /* On a phone the papers sit in one row that scrolls sideways: bring the first unread one into it. */
        var fresh = papers.querySelector('.is-new');
        if (fresh) papers.scrollLeft = Math.max(0, fresh.offsetLeft - papers.offsetLeft - 24);
      } else if (mode === 'confirm') {
        g = group('');
        g.appendChild(button(t('b.yes'), function () { run(lang() === 'sr' ? 'da' : 'yes'); }));
        g.appendChild(button(t('b.no'), function () { run(lang() === 'sr' ? 'ne' : 'no'); }));
      } else if (mode === 'bills') {
        g = group('');
        var boxes = [];
        day.bills.forEach(function (b, i) {
          var w = make('label', 'term-check'), c = make('input'), s = make('span');
          c.type = 'checkbox'; s.textContent = L(b.nameKey) + ', ' + b.amountDm + ' DM';
          w.appendChild(c); w.appendChild(s); g.appendChild(w); boxes.push(c);
        });
        g = group('');
        g.appendChild(button(t('b.pay'), function () {
          run(boxes.map(function (c, i) { return c.checked ? i + 1 : 0; }).filter(Boolean).join(' '));
        }, 'dn-btn--fill'));
        g.appendChild(button(t('b.paynone'), function () { run(''); }));
      } else if (mode === 'tips') {
        g = group('');
        var f = numberField(L(day.fieldAgents[tipAt].nameKey) + ', DM', '');
        g.appendChild(f);
        g.appendChild(button(t('b.tip'), function () { run(f.input.value); }, 'dn-btn--fill'));
      } else if (mode === 'done') {
        g = group('');
        g.appendChild(button(t('b.again'), function () { begin(); }, 'dn-btn--fill'));
      }
    }

    function paintLevy(c) {
      var g = group(t('f.card', [name(c), goods(c)]));
      var est = numberField(t('field.estimate')), wr = numberField(t('field.written')), col = numberField(t('field.collected'));
      g = group(''); g.appendChild(est); g.appendChild(wr); g.appendChild(col);
      g = group('');
      ['T', 'P', 'U'].forEach(function (k) {
        g.appendChild(button(STAMPS[k].toUpperCase(), function () {
          var v = [est.input.value.trim() || '0', wr.input.value.trim() || '0', col.input.value.trim() || '0'];
          run((lang() === 'sr' ? 'namet ' : 'levy ') + c.id + ' ' + v.join(' ') + ' ' + k);
        }, 'is-stamp'));
      });
      g.appendChild(button(t('b.back'), function () { form = null; paint(); }));
      var n = make('p', 'term-note'); n.textContent = t('f.note'); el.actions.appendChild(n);
      est.input.focus({ preventScroll: true });
    }

    /* When the page changes language, the buttons and the bracket follow. What is already printed stays. */
    new MutationObserver(function () { if (session) paint(); }).observe(root, { attributes: true, attributeFilter: ['data-lang'] });

    begin();
  }

  function json(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); });
  }

  window.SluzbaIgra = {
    mount: function (host, base) {
      base = base || 'assets/sluzba/';
      return Promise.all([json(base + 'proba.json'), json(base + 'sr.json'), json(base + 'en.json')]).then(function (a) {
        start(host, { day: a[0], sr: a[1], en: a[2] });
      }).catch(function () {
        host.textContent = T[lang()]['load.fail'];
      });
    }
  };
})();
