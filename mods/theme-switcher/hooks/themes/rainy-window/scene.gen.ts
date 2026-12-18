// 由 scripts/gen-scenes.ts 從 ../../../scenes/rainy-window.ts 組出來，不要手改：改 rainy-window.ts 後執行 `bun run gen`。
export const scene = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
  <style>
    @keyframes fade{0%{opacity:0}9%{opacity:1}88%{opacity:1}100%{opacity:0}}
    @keyframes run-0{0%{transform:translateY(-230px)}20.4%{transform:translateY(-191px)}40.3%{transform:translateY(-118px)}61.5%{transform:translateY(-68px)}84.4%{transform:translateY(2px)}100%{transform:translateY(75px)}}
    @keyframes wake-0{0%{transform:scaleY(0.000)}20.4%{transform:scaleY(0.170)}40.3%{transform:scaleY(0.487)}61.5%{transform:scaleY(0.706)}84.4%{transform:scaleY(1.000)}100%{transform:scaleY(1.000)}}
    .run-0{animation:run-0 37s ease-in-out -16.7s infinite,fade 37s ease-in-out -16.7s infinite}
    .wake-0{animation:wake-0 37s ease-in-out -16.7s infinite}
    @keyframes run-1{0%{transform:translateY(-330px)}20%{transform:translateY(-248px)}40.3%{transform:translateY(-112px)}57.1%{transform:translateY(-49px)}75.7%{transform:translateY(82px)}100%{transform:translateY(150px)}}
    @keyframes wake-1{0%{transform:scaleY(0.000)}20%{transform:scaleY(0.250)}40.3%{transform:scaleY(0.660)}57.1%{transform:scaleY(0.852)}75.7%{transform:scaleY(1.000)}100%{transform:scaleY(1.000)}}
    .run-1{animation:run-1 37s ease-in-out -24.1s infinite,fade 37s ease-in-out -24.1s infinite}
    .wake-1{animation:wake-1 37s ease-in-out -24.1s infinite}
    @keyframes run-2{0%{transform:translateY(-165px)}18.8%{transform:translateY(-126px)}38.7%{transform:translateY(-69px)}59.8%{transform:translateY(-34px)}78%{transform:translateY(5px)}100%{transform:translateY(55px)}}
    @keyframes wake-2{0%{transform:scaleY(0.000)}18.8%{transform:scaleY(0.185)}38.7%{transform:scaleY(0.456)}59.8%{transform:scaleY(0.623)}78%{transform:scaleY(0.809)}100%{transform:scaleY(1.000)}}
    .run-2{animation:run-2 29s ease-in-out -22.6s infinite,fade 29s ease-in-out -22.6s infinite}
    .wake-2{animation:wake-2 29s ease-in-out -22.6s infinite}
    @keyframes run-3{0%{transform:translateY(-130px)}19.1%{transform:translateY(-102px)}40.2%{transform:translateY(-65px)}57.7%{transform:translateY(-37px)}74.7%{transform:translateY(-6px)}100%{transform:translateY(32px)}}
    @keyframes wake-3{0%{transform:scaleY(0.000)}19.1%{transform:scaleY(0.214)}40.2%{transform:scaleY(0.497)}57.7%{transform:scaleY(0.713)}74.7%{transform:scaleY(0.952)}100%{transform:scaleY(1.000)}}
    .run-3{animation:run-3 23s ease-in-out -2.8s infinite,fade 23s ease-in-out -2.8s infinite}
    .wake-3{animation:wake-3 23s ease-in-out -2.8s infinite}
    @keyframes run-4{0%{transform:translateY(-130px)}18.5%{transform:translateY(-68px)}40%{transform:translateY(5px)}62.8%{transform:translateY(73px)}80%{transform:translateY(103px)}100%{transform:translateY(130px)}}
    @keyframes wake-4{0%{transform:scaleY(0.000)}18.5%{transform:scaleY(0.474)}40%{transform:scaleY(1.000)}62.8%{transform:scaleY(1.000)}80%{transform:scaleY(1.000)}100%{transform:scaleY(1.000)}}
    .run-4{animation:run-4 27s ease-in-out -17.3s infinite,fade 27s ease-in-out -17.3s infinite}
    .wake-4{animation:wake-4 27s ease-in-out -17.3s infinite}
    @keyframes run-5{0%{transform:translateY(-120px)}17%{transform:translateY(-83px)}33.1%{transform:translateY(-43px)}56.9%{transform:translateY(-4px)}78.2%{transform:translateY(23px)}100%{transform:translateY(60px)}}
    @keyframes wake-5{0%{transform:scaleY(0.000)}17%{transform:scaleY(0.306)}33.1%{transform:scaleY(0.643)}56.9%{transform:scaleY(0.965)}78.2%{transform:scaleY(1.000)}100%{transform:scaleY(1.000)}}
    .run-5{animation:run-5 25s ease-in-out -10.0s infinite,fade 25s ease-in-out -10.0s infinite}
    .wake-5{animation:wake-5 25s ease-in-out -10.0s infinite}
  </style>
  <defs>
    <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0e1622"/>
      <stop offset="0.55" stop-color="#152131"/>
      <stop offset="1" stop-color="#22303f"/>
    </linearGradient>
    <radialGradient id="amber">
      <stop offset="0" stop-color="#f2a14a" stop-opacity="0.6"/>
      <stop offset="0.4" stop-color="#f2a14a" stop-opacity="0.62"/>
      <stop offset="0.72" stop-color="#f2a14a" stop-opacity="0.9"/>
      <stop offset="0.88" stop-color="#f2a14a" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#f2a14a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="warm">
      <stop offset="0" stop-color="#ffd9a0" stop-opacity="0.6"/>
      <stop offset="0.4" stop-color="#ffd9a0" stop-opacity="0.62"/>
      <stop offset="0.72" stop-color="#ffd9a0" stop-opacity="0.9"/>
      <stop offset="0.88" stop-color="#ffd9a0" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="red">
      <stop offset="0" stop-color="#e8574d" stop-opacity="0.6"/>
      <stop offset="0.4" stop-color="#e8574d" stop-opacity="0.62"/>
      <stop offset="0.72" stop-color="#e8574d" stop-opacity="0.9"/>
      <stop offset="0.88" stop-color="#e8574d" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#e8574d" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="teal">
      <stop offset="0" stop-color="#58b8b4" stop-opacity="0.6"/>
      <stop offset="0.4" stop-color="#58b8b4" stop-opacity="0.62"/>
      <stop offset="0.72" stop-color="#58b8b4" stop-opacity="0.9"/>
      <stop offset="0.88" stop-color="#58b8b4" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#58b8b4" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="blue">
      <stop offset="0" stop-color="#7fa6dc" stop-opacity="0.6"/>
      <stop offset="0.4" stop-color="#7fa6dc" stop-opacity="0.62"/>
      <stop offset="0.72" stop-color="#7fa6dc" stop-opacity="0.9"/>
      <stop offset="0.88" stop-color="#7fa6dc" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#7fa6dc" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="violet">
      <stop offset="0" stop-color="#a583d8" stop-opacity="0.6"/>
      <stop offset="0.4" stop-color="#a583d8" stop-opacity="0.62"/>
      <stop offset="0.72" stop-color="#a583d8" stop-opacity="0.9"/>
      <stop offset="0.88" stop-color="#a583d8" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#a583d8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="haze">
      <stop offset="0" stop-color="#e59a52" stop-opacity="0.42"/>
      <stop offset="0.5" stop-color="#b9774a" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#b9774a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="calm" cx="0.42" cy="0.4" r="0.62">
      <stop offset="0" stop-color="#121a26" stop-opacity="0.92"/>
      <stop offset="0.6" stop-color="#121a26" stop-opacity="0.78"/>
      <stop offset="1" stop-color="#121a26" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="clear" cx="0.42" cy="0.4" r="0.66">
      <stop offset="0.5" stop-color="#000000"/>
      <stop offset="1" stop-color="#ffffff"/>
    </radialGradient>
    <mask id="edges"><rect width="100%" height="100%" fill="url(#clear)"/></mask>
    <filter id="far" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="11"/></filter>
    <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="near" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="fog" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.0045" numOctaves="2" seed="6"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.66  0 0 0 0 0.75  0 0 0 0 0.86  1.5 0 0 0 -0.5"/>
    </filter>
    <linearGradient id="lens-cool" x1="0.4" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#070c14" stop-opacity="0.72"/>
      <stop offset="0.55" stop-color="#2c3d54" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#a9c2dc" stop-opacity="0.72"/>
    </linearGradient>
    <linearGradient id="lens-glow" x1="0.4" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#0b0d14" stop-opacity="0.74"/>
      <stop offset="0.5" stop-color="#4d3f3c" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffc27a" stop-opacity="0.85"/>
    </linearGradient>
    <linearGradient id="rim-cool" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ea6c0" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#dfeaf6" stop-opacity="0.7"/>
    </linearGradient>
    <linearGradient id="rim-glow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ea6c0" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#ffe2b8" stop-opacity="0.8"/>
    </linearGradient>
    <linearGradient id="trail" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0a1019" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#0a1019" stop-opacity="0.3"/>
      <stop offset="1" stop-color="#0a1019" stop-opacity="0.42"/>
    </linearGradient>
    <g id="round-cool"><path d="M0 -9.6C5.6 -9.8 9.6 -5.4 9.5 0.3C9.4 6 5.4 10.2 -0.2 10.1C-5.8 10 -9.6 5.8 -9.5 0.1C-9.4 -5.4 -5.4 -9.4 0 -9.6Z" fill="url(#lens-cool)" stroke="url(#rim-cool)" stroke-width="0.7"/><ellipse cx="-3.2" cy="-4.4" rx="2" ry="1.3" transform="rotate(-35 -3.2 -4.4)" fill="#f4f9ff" opacity="0.28"/></g>
    <g id="round-glow"><path d="M0 -9.6C5.6 -9.8 9.6 -5.4 9.5 0.3C9.4 6 5.4 10.2 -0.2 10.1C-5.8 10 -9.6 5.8 -9.5 0.1C-9.4 -5.4 -5.4 -9.4 0 -9.6Z" fill="url(#lens-glow)" stroke="url(#rim-glow)" stroke-width="0.7"/><ellipse cx="-3.2" cy="-4.4" rx="2" ry="1.3" transform="rotate(-35 -3.2 -4.4)" fill="#f4f9ff" opacity="0.28"/></g>
    <g id="squat-cool"><path d="M-1 -8.2C4.2 -9.4 10.8 -6 10.9 -0.4C11 5.6 6.6 8.8 0.6 9C-5.6 9.2 -10.8 6.2 -10.6 0.6C-10.4 -4.4 -6 -7.2 -1 -8.2Z" fill="url(#lens-cool)" stroke="url(#rim-cool)" stroke-width="0.7"/><ellipse cx="-3.2" cy="-4.4" rx="2" ry="1.3" transform="rotate(-35 -3.2 -4.4)" fill="#f4f9ff" opacity="0.28"/></g>
    <g id="squat-glow"><path d="M-1 -8.2C4.2 -9.4 10.8 -6 10.9 -0.4C11 5.6 6.6 8.8 0.6 9C-5.6 9.2 -10.8 6.2 -10.6 0.6C-10.4 -4.4 -6 -7.2 -1 -8.2Z" fill="url(#lens-glow)" stroke="url(#rim-glow)" stroke-width="0.7"/><ellipse cx="-3.2" cy="-4.4" rx="2" ry="1.3" transform="rotate(-35 -3.2 -4.4)" fill="#f4f9ff" opacity="0.28"/></g>
    <g id="tall-cool"><path d="M0.2 -14C3.6 -13 5.4 -7.6 7.2 -2.6C9.4 3.6 7 10.8 0 10.9C-7 11 -9.2 3.8 -7.2 -2.4C-5.6 -7.4 -3.4 -13.2 0.2 -14Z" fill="url(#lens-cool)" stroke="url(#rim-cool)" stroke-width="0.7"/><ellipse cx="-3.2" cy="-4.4" rx="2" ry="1.3" transform="rotate(-35 -3.2 -4.4)" fill="#f4f9ff" opacity="0.28"/></g>
    <g id="tall-glow"><path d="M0.2 -14C3.6 -13 5.4 -7.6 7.2 -2.6C9.4 3.6 7 10.8 0 10.9C-7 11 -9.2 3.8 -7.2 -2.4C-5.6 -7.4 -3.4 -13.2 0.2 -14Z" fill="url(#lens-glow)" stroke="url(#rim-glow)" stroke-width="0.7"/><ellipse cx="-3.2" cy="-4.4" rx="2" ry="1.3" transform="rotate(-35 -3.2 -4.4)" fill="#f4f9ff" opacity="0.28"/></g>
    <path id="mist-s" d="M867 217h0M1281 812h0M589 257h0M668 686h0M801 268h0M898 957h0M1146 243h0M686 202h0M639 690h0M955 594h0M365 811h0M207 906h0M1442 14h0M1589 884h0M559 613h0M750 663h0M16 598h0M441 395h0M224 316h0M972 417h0M484 936h0M1176 261h0M846 77h0M1105 96h0M1212 347h0M1440 96h0M438 436h0M236 297h0M1079 120h0M1341 406h0M100 786h0M616 199h0M190 363h0M1182 831h0M542 870h0M1168 638h0M1345 455h0M595 749h0M1514 431h0M1576 273h0M926 281h0M587 69h0M656 126h0M792 563h0M93 20h0M230 237h0M802 834h0M698 140h0M1179 582h0M1084 159h0M190 516h0M65 925h0M982 85h0M473 350h0M1245 181h0M542 654h0M12 91h0M783 811h0M825 135h0M470 625h0M1294 452h0M532 660h0M952 271h0M1187 841h0M399 121h0M734 842h0M1255 372h0M582 150h0M1471 305h0M1346 914h0M224 255h0M533 868h0M1511 681h0M322 156h0M719 850h0M872 862h0M0 223h0M804 217h0M119 1000h0M288 487h0M170 160h0M256 901h0M304 21h0M260 352h0M1140 823h0M852 252h0M182 771h0M190 550h0M848 792h0M1536 506h0M320 323h0M620 503h0M1484 412h0M1036 304h0M934 366h0M1445 651h0M185 77h0M177 806h0M1207 557h0M685 388h0M41 295h0M185 940h0M27 13h0M158 452h0M175 245h0M876 155h0M183 841h0M645 430h0M1494 741h0M1068 841h0M406 14h0M609 582h0M872 869h0M591 555h0M977 870h0M599 507h0M693 966h0M1114 651h0M687 713h0M356 641h0M950 39h0M1527 221h0M462 16h0M386 790h0M967 597h0M485 647h0M627 47h0M973 678h0M579 1h0M1346 605h0M128 504h0M1459 246h0M705 928h0M1583 440h0M825 189h0M1228 891h0M1425 21h0M1039 232h0M1045 47h0M1080 844h0M1355 650h0M246 955h0M1251 682h0M449 306h0M209 932h0M998 764h0M686 839h0M679 469h0M703 595h0M1062 953h0M212 446h0M96 536h0M619 600h0M1509 532h0M657 692h0M126 417h0M323 586h0M959 924h0M899 511h0M1185 62h0M840 603h0M1188 801h0M1587 918h0M451 263h0M492 665h0M1596 110h0M788 65h0M186 623h0M1271 457h0M641 37h0M1216 316h0M1086 396h0M138 697h0M48 522h0M33 980h0M735 20h0M998 797h0M866 789h0M106 207h0M1513 965h0M845 182h0M1490 238h0M171 890h0M452 694h0M421 769h0M73 14h0M462 671h0M1329 904h0M557 562h0M44 404h0M579 563h0M595 566h0M965 167h0M927 409h0M66 505h0M493 980h0M944 903h0M1197 755h0M1451 907h0M105 498h0M610 297h0M800 434h0M581 285h0M781 592h0M1572 190h0M1023 882h0M1292 891h0M199 40h0M38 319h0M1022 456h0M119 991h0M1345 861h0M1131 210h0M940 155h0M229 268h0M483 460h0M1448 210h0M815 722h0M283 475h0M636 260h0M1097 513h0M1076 142h0M734 795h0M934 560h0M1054 709h0M944 592h0M1543 457h0M792 589h0M1477 658h0M1228 53h0M1054 806h0M732 597h0M1033 519h0M850 848h0M931 324h0M865 101h0M743 888h0M406 510h0M1498 331h0M1556 515h0M1067 399h0M122 875h0M309 603h0M1459 498h0M1065 278h0M680 671h0M899 999h0M1563 236h0M516 597h0M1276 678h0M118 844h0M75 861h0M448 4h0M826 772h0M1312 91h0M486 600h0M1515 240h0M1280 394h0M166 372h0M1317 955h0M1347 871h0M1569 918h0M1361 689h0M1153 703h0M260 83h0M39 128h0M573 810h0M1475 46h0M657 927h0M443 647h0M287 135h0M11 534h0M1362 271h0M355 853h0M1185 492h0M389 614h0M139 197h0M776 971h0M1395 304h0M944 353h0M1149 964h0M1104 653h0M257 387h0M387 332h0M1276 534h0M1515 563h0M1131 973h0M848 547h0M626 126h0M364 176h0M126 998h0M1542 970h0M1323 13h0M831 381h0M1140 147h0M931 932h0M1044 865h0M459 64h0M783 722h0M137 590h0M646 622h0M580 941h0M1366 404h0M912 503h0M274 125h0M363 294h0M892 802h0M181 41h0M870 313h0M416 450h0M947 51h0M106 936h0M790 31h0M1368 266h0M690 461h0M1229 552h0M720 664h0M1400 508h0M1154 224h0M775 451h0M1475 92h0M1441 364h0M971 67h0M321 437h0M875 549h0M1256 581h0M1522 766h0M1044 313h0M415 259h0M1333 8h0M50 884h0M669 309h0M804 54h0M1135 242h0M783 903h0M1075 31h0M507 264h0M1489 667h0M1252 258h0M1425 520h0M849 853h0M1294 331h0M1100 683h0M1372 243h0M325 621h0M794 262h0M1268 426h0M338 89h0M369 315h0M409 758h0M734 519h0M961 297h0M1150 477h0M1566 872h0M677 238h0M505 903h0M1356 437h0M316 260h0M857 437h0M1589 332h0M1583 297h0M1270 867h0M775 107h0M703 148h0M715 651h0M186 358h0M835 90h0M1021 578h0M1455 303h0M1594 633h0M830 807h0M654 924h0M1061 713h0M1038 747h0M151 590h0M256 813h0M1085 564h0M1185 728h0M866 526h0M388 530h0M646 307h0M782 736h0M865 421h0M830 765h0M84 601h0M1449 213h0M1214 775h0M697 448h0M915 411h0M18 947h0M682 214h0M518 450h0M405 887h0M507 63h0M1457 74h0M1019 414h0M84 315h0M503 595h0M699 22h0M908 905h0M1224 403h0M280 575h0M263 977h0M1496 300h0M1099 688h0M367 562h0M79 122h0M262 341h0M616 840h0M591 331h0M391 369h0M991 924h0M1045 396h0M1175 700h0M1357 288h0M210 611h0M2 950h0M588 79h0M1010 161h0M833 292h0M1424 150h0M515 356h0M1039 50h0M1361 739h0M926 655h0M292 738h0M1076 809h0M913 598h0M169 806h0M867 109h0M805 376h0M1286 777h0M1103 389h0M841 229h0M656 220h0M677 17h0M586 238h0M1361 58h0M1397 498h0M1081 691h0M350 740h0M341 202h0M1511 136h0M1306 376h0M407 124h0M303 139h0M641 75h0M660 53h0M1244 454h0M673 895h0M159 338h0M313 575h0M869 500h0M169 511h0M178 974h0M206 394h0M1282 568h0M1063 596h0M1453 145h0M355 227h0M782 882h0M1454 711h0M823 639h0M1018 106h0M345 63h0M209 589h0M327 69h0M1140 664h0M444 182h0M382 169h0M763 310h0M12 263h0M1594 100h0M5 171h0M550 671h0M630 8h0M1401 208h0M1282 439h0M1113 915h0M470 609h0M1580 923h0M1281 992h0M319 693h0M333 144h0M497 609h0M561 984h0M852 735h0M1259 318h0M1210 26h0M61 429h0M98 935h0M418 857h0M41 632h0M1522 831h0M1322 10h0M761 920h0M68 28h0M248 968h0M493 673h0M1273 407h0M333 437h0M815 991h0M1135 908h0M1353 701h0M475 121h0M386 36h0M238 581h0M250 359h0M205 597h0M1316 866h0M1519 665h0M1241 22h0M666 697h0M1264 616h0M1000 593h0M112 660h0M871 590h0M1144 320h0M1297 607h0M1019 769h0M463 632h0M343 340h0M1054 103h0M361 508h0M1082 767h0M1057 919h0M1277 931h0M93 3h0M1039 263h0M431 304h0M1123 344h0M1136 798h0M1515 602h0M1478 956h0M772 841h0M679 570h0M873 623h0M525 5h0M859 172h0M1094 246h0M587 10h0M1047 83h0M1193 405h0M661 972h0M496 170h0M1105 131h0M121 182h0M1231 281h0M56 706h0M1330 959h0M480 225h0M347 447h0M736 270h0M757 74h0M1553 158h0M1309 853h0M1436 650h0M988 758h0M1038 854h0M1450 22h0M306 380h0M1153 652h0M22 689h0M896 587h0M1415 149h0M1471 916h0M155 821h0M1297 222h0M1498 24h0M278 992h0M905 834h0M382 485h0M669 793h0M49 289h0M495 202h0M1543 505h0M800 839h0M505 228h0M68 247h0M52 889h0M416 416h0M207 905h0M74 326h0M1109 28h0M745 683h0M895 960h0M586 732h0M1599 71h0M381 103h0M257 286h0M863 315h0M1044 673h0M539 262h0M658 859h0M1107 228h0M783 77h0M203 233h0M314 947h0M170 463h0M316 800h0M782 505h0M1595 345h0M1532 843h0M1180 122h0M190 542h0M1137 551h0M312 676h0M580 890h0M1128 11h0M346 236h0M1130 65h0M722 845h0M663 940h0M749 747h0M229 741h0M863 727h0M417 587h0M568 226h0M203 896h0M883 702h0M1413 999h0M1499 806h0M224 630h0M696 175h0M616 261h0M994 200h0M1424 8h0M1058 345h0M1193 881h0M1307 869h0M1163 786h0M222 828h0M279 806h0M981 173h0M218 883h0M833 245h0M725 949h0M84 856h0M117 919h0M1158 4h0M1108 370h0M736 18h0M779 698h0M474 872h0M931 862h0M113 432h0M71 975h0M259 677h0M1028 446h0M120 229h0M677 650h0M1171 403h0M1563 734h0M863 178h0M138 372h0M849 46h0M1454 953h0M1578 322h0M526 943h0M892 698h0M400 191h0M619 376h0M73 397h0M600 143h0M1417 666h0M12 714h0M1314 997h0M837 262h0M315 97h0M1008 790h0M68 18h0M811 210h0M839 506h0M463 503h0M552 343h0M716 491h0M1034 946h0M491 392h0M1143 193h0M1042 872h0M190 536h0M961 368h0M191 182h0M366 543h0M509 196h0M24 292h0M541 1h0M792 834h0M1268 846h0M673 314h0M44 152h0M1137 489h0M104 439h0M1307 124h0M828 88h0M907 407h0M1509 762h0M390 392h0M1302 589h0M486 274h0M1151 705h0M775 714h0M670 728h0M1380 818h0M340 33h0M5 467h0M668 129h0M1456 273h0M533 952h0M286 931h0M432 859h0M1237 610h0M59 744h0M1236 758h0M322 259h0M1422 188h0M1391 183h0M722 608h0M33 148h0M107 604h0M1087 339h0M149 815h0M986 967h0M897 88h0M771 36h0M951 222h0M776 440h0M749 79h0M972 201h0M1312 468h0M1395 400h0M366 183h0M462 632h0M716 87h0M726 699h0M557 546h0M1311 554h0M395 552h0M1480 208h0M450 355h0M672 834h0M1013 30h0M1452 742h0M1093 104h0M1221 38h0M372 487h0M887 246h0M1575 875h0M137 323h0M181 748h0M1164 899h0M1507 302h0M839 318h0M169 554h0M57 346h0M1434 283h0M1559 437h0M995 178h0M422 392h0M213 649h0"/>
    <path id="mist-m" d="M911 258h0M1435 321h0M1302 129h0M792 435h0M682 227h0M331 428h0M1021 301h0M476 711h0M252 79h0M243 505h0M601 64h0M46 962h0M729 796h0M79 80h0M1445 898h0M160 587h0M1368 862h0M847 768h0M1141 167h0M499 640h0M1231 875h0M580 357h0M1181 758h0M840 21h0M250 578h0M420 443h0M987 690h0M1227 767h0M1401 542h0M1059 768h0M799 304h0M410 82h0M1425 717h0M361 461h0M870 895h0M810 575h0M1446 204h0M994 166h0M668 831h0M765 433h0M1492 89h0M308 597h0M441 802h0M603 911h0M1247 880h0M561 781h0M512 679h0M735 214h0M1517 15h0M1379 928h0M375 105h0M338 659h0M1203 615h0M1036 23h0M1119 914h0M165 419h0M1410 441h0M472 250h0M390 5h0M107 286h0M1086 637h0M1569 300h0M1577 258h0M1127 516h0M519 864h0M13 931h0M1013 634h0M1348 862h0M686 39h0M1561 470h0M260 848h0M1083 8h0M0 83h0M811 275h0M752 434h0M1507 934h0M1498 656h0M1402 995h0M1541 76h0M29 609h0M274 240h0M573 627h0M314 265h0M1290 649h0M1479 738h0M1083 430h0M178 667h0M85 487h0M326 845h0M699 40h0M1083 1h0M391 943h0M482 115h0M663 228h0M535 874h0M198 679h0M291 506h0M582 697h0M461 265h0M70 189h0M1172 642h0M1223 892h0M1261 491h0M1414 482h0M679 821h0M1005 648h0M819 173h0M1550 84h0M645 60h0M166 958h0M161 203h0M321 451h0M1178 666h0M1238 886h0M507 675h0M266 94h0M1404 340h0M331 140h0M1109 872h0M520 170h0M834 903h0M1229 766h0M42 81h0M412 555h0M1089 970h0M970 259h0M844 643h0M799 885h0M905 473h0M862 773h0M52 435h0M1008 482h0M1451 830h0M394 28h0M1507 561h0M80 216h0M992 625h0M1488 2h0M688 666h0M154 497h0M681 358h0M1556 447h0M269 830h0M31 896h0M582 856h0M397 91h0M505 341h0M958 598h0M825 704h0M308 322h0M648 561h0M381 931h0M324 215h0M1246 58h0M1482 262h0M905 398h0M1226 750h0M1138 898h0M173 290h0M436 556h0M435 234h0M728 307h0M70 616h0M1495 135h0M573 416h0M1582 582h0M1115 550h0M823 444h0M962 624h0M389 681h0M1016 199h0M532 35h0M418 711h0M745 584h0M218 214h0M241 398h0M1353 43h0M269 147h0M394 573h0M1505 131h0M1160 608h0M701 265h0M996 119h0M1128 446h0M252 562h0M860 639h0M501 721h0M563 211h0M377 450h0M782 282h0M523 386h0M773 191h0M763 411h0M925 855h0M714 213h0M743 768h0M61 497h0M645 350h0M1343 832h0M285 205h0M1028 203h0M784 917h0M1421 94h0M355 140h0M1561 207h0M368 346h0M1418 921h0M317 283h0M1330 208h0M1076 761h0M730 634h0M234 899h0M1583 403h0M168 462h0M158 679h0M33 267h0M3 205h0M712 906h0M528 305h0M561 303h0M336 209h0M1318 618h0M1028 523h0M1199 387h0M440 39h0M83 2h0M351 990h0M1313 304h0M193 322h0M1351 645h0M774 544h0M1372 336h0M62 181h0M550 388h0M199 452h0M1088 673h0M1426 472h0M1219 991h0M1570 931h0M186 185h0M487 756h0M1395 417h0M852 912h0M1218 249h0M1221 133h0M876 262h0M710 185h0M1183 777h0M249 46h0M1391 663h0M616 83h0M518 102h0M470 714h0M970 779h0M825 38h0M894 916h0M166 471h0M888 679h0M1579 426h0M583 773h0M1168 444h0M825 349h0M1239 276h0M1541 903h0M1281 614h0M1082 635h0M208 978h0M1244 679h0M277 718h0M155 258h0M1437 453h0M176 106h0M740 124h0M651 567h0M843 641h0M1560 41h0M1084 957h0M62 868h0M594 543h0M951 34h0M1544 419h0M666 128h0M1526 479h0M188 777h0M577 251h0M398 957h0M1422 605h0M1359 528h0M1597 828h0M1324 376h0M500 210h0M1544 14h0M436 203h0M101 715h0M632 952h0M503 500h0M892 0h0M80 949h0M61 817h0M1497 511h0M282 438h0M429 944h0M300 164h0M216 964h0M635 224h0M1349 722h0M1071 274h0M341 359h0M1220 861h0M1560 834h0M154 356h0M243 780h0M54 503h0M675 917h0M1476 939h0M1418 246h0M1589 50h0M199 735h0M1011 841h0M1518 840h0M972 627h0M273 964h0M662 992h0M217 208h0M713 994h0M1126 444h0M791 195h0M526 736h0M1463 859h0M1434 61h0M431 766h0M1410 572h0M1093 865h0M1439 174h0M135 693h0M1451 217h0M449 633h0M342 155h0M202 842h0M1375 957h0"/>
    <path id="mist-l" d="M177 820h0M404 25h0M263 440h0M1099 409h0M1379 965h0M683 980h0M37 214h0M246 889h0M523 574h0M11 15h0M920 240h0M1516 373h0M138 452h0M584 263h0M400 721h0M876 487h0M1455 370h0M1256 827h0M141 196h0M1016 510h0M745 350h0M1030 557h0M807 398h0M406 890h0M730 403h0M964 824h0M1587 780h0M686 435h0M371 334h0M1500 251h0M1488 279h0M664 455h0M1206 980h0M631 887h0M71 923h0M332 28h0M1428 527h0M419 788h0M86 892h0M27 703h0M119 742h0M1208 301h0M1108 633h0M1319 651h0M540 254h0M1523 873h0M446 213h0M226 478h0M1325 190h0M95 92h0M1293 98h0M1381 645h0M1508 689h0M1047 915h0M1550 514h0M1197 584h0M1020 380h0M501 560h0M1169 443h0M607 249h0M846 359h0M767 558h0M1301 286h0M1029 891h0M1384 878h0M645 157h0M745 180h0M353 575h0M1389 777h0M118 617h0M1400 104h0M386 339h0M377 800h0M901 723h0M1286 89h0M1290 659h0M1061 573h0M521 736h0M765 245h0M1336 989h0M1186 367h0M1202 162h0M1167 119h0M1116 605h0M1047 62h0M904 866h0M276 984h0M1149 976h0M611 872h0M1164 131h0M1083 24h0M174 250h0M420 161h0M943 30h0M692 559h0M1159 355h0M733 909h0M464 731h0M220 823h0M1354 693h0M881 498h0M1221 581h0M295 499h0M622 336h0M1582 984h0M1008 38h0M874 33h0M202 748h0M151 773h0M499 318h0M246 850h0M1164 73h0M1549 539h0M501 751h0M862 919h0M328 162h0M502 260h0M115 308h0M126 135h0M893 324h0M718 356h0M890 168h0M1349 662h0M1091 363h0M1471 657h0M1205 359h0M318 906h0M721 476h0M1175 202h0M778 395h0"/>
  </defs>

  <!-- 夜空 -->
  <rect width="100%" height="100%" fill="url(#night)"/>

  <!-- 窗外失焦的城市 -->
  <svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMax slice">
    <path d="M-20 1000V850h130V1000ZM130 1000V800h90V1000ZM240 1000V872h130V1000ZM390 1000V826h80V1000ZM490 1000V868h140V1000ZM650 1000V812h90V1000ZM760 1000V856h120V1000ZM900 1000V770h92V1000ZM1010 1000V826h110V1000ZM1140 1000V720h96V1000ZM1252 1000V640h110V1000ZM1376 1000V480h104V1000ZM1494 1000V330h130V1000Z" fill="#0b121c" opacity="0.62" filter="url(#far)"/>
    <ellipse cx="1480" cy="820" rx="520" ry="420" fill="url(#haze)"/>
    <ellipse cx="900" cy="1010" rx="900" ry="190" fill="url(#haze)"/>
    <g filter="url(#near)" fill="none" stroke-linecap="round" opacity="0.5">
      <path d="M1414 765h0M507 982h0M966 880h0M1328 895h0M744 924h0M1036 958h0M422 979h0M521 918h0M914 967h0M1026 890h0M918 944h0M1319 795h0M283 925h0M1155 830h0M1591 877h0M1324 770h0M1160 877h0M1284 766h0M893 952h0M1190 814h0M424 936h0M1595 476h0M1543 673h0M1263 945h0M1523 723h0M1350 968h0M945 908h0M683 921h0M1230 980h0M828 915h0M1536 800h0M214 970h0M1134 894h0M1091 867h0M1329 985h0M1029 903h0M63 920h0M117 940h0M1533 960h0M773 927h0M1440 911h0M633 940h0M1229 902h0M1472 969h0M1092 866h0M829 921h0" stroke="#f2a14a" stroke-width="13"/>
      <path d="M1472 692h0M1497 937h0M742 963h0M1112 943h0M650 951h0M770 981h0M1185 811h0M462 960h0M929 882h0M1143 869h0M1104 907h0M966 918h0M1194 939h0M1261 840h0M589 961h0M201 967h0M1295 868h0M1146 962h0M615 974h0M903 901h0M227 973h0M488 967h0M1133 832h0M453 934h0M1175 906h0M702 936h0M427 935h0M970 967h0M1119 901h0M1212 922h0M1307 894h0M611 968h0M976 929h0M730 959h0M886 938h0M574 950h0M922 925h0M1451 811h0M613 950h0M1358 974h0" stroke="#ffd9a0" stroke-width="9"/>
      <path d="M1529 601h0M569 953h0M1492 759h0M700 916h0M796 930h0M759 953h0M442 917h0M289 985h0M584 984h0M1336 850h0M797 981h0M986 966h0M1437 981h0M1146 935h0M1072 975h0M971 968h0" stroke="#e8574d" stroke-width="11"/>
      <path d="M1585 489h0M1530 741h0M1328 782h0M734 972h0M515 945h0M590 964h0M1474 602h0M641 963h0M673 940h0M392 918h0M985 960h0M623 968h0M1126 972h0M1509 675h0" stroke="#7fa6dc" stroke-width="8"/>
    </g>
    <g filter="url(#near)">
      <circle cx="1508" cy="742" r="40" fill="url(#amber)" opacity="0.75"/>
      <circle cx="1418" cy="806" r="30" fill="url(#warm)" opacity="0.6"/>
      <circle cx="1562" cy="596" r="34" fill="url(#amber)" opacity="0.6"/>
      <circle cx="1452" cy="664" r="24" fill="url(#red)" opacity="0.6"/>
      <circle cx="1576" cy="846" r="32" fill="url(#teal)" opacity="0.5"/>
      <circle cx="1366" cy="716" r="20" fill="url(#violet)" opacity="0.5"/>
      <circle cx="1530" cy="468" r="24" fill="url(#warm)" opacity="0.45"/>
      <circle cx="1466" cy="540" r="18" fill="url(#blue)" opacity="0.45"/>
      <circle cx="1588" cy="352" r="26" fill="url(#amber)" opacity="0.4"/>
      <circle cx="1500" cy="380" r="14" fill="url(#teal)" opacity="0.35"/>
      <circle cx="1556" cy="250" r="13" fill="url(#red)" opacity="0.3"/>
      <circle cx="1588" cy="148" r="16" fill="url(#warm)" opacity="0.2"/>
      <circle cx="1330" cy="862" r="32" fill="url(#amber)" opacity="0.65"/>
      <circle cx="1462" cy="910" r="36" fill="url(#warm)" opacity="0.55"/>
      <circle cx="1230" cy="872" r="20" fill="url(#violet)" opacity="0.35"/>
      <circle cx="1120" cy="884" r="22" fill="url(#warm)" opacity="0.5"/>
      <circle cx="1052" cy="930" r="28" fill="url(#amber)" opacity="0.5"/>
      <circle cx="1004" cy="870" r="15" fill="url(#blue)" opacity="0.4"/>
      <circle cx="936" cy="906" r="19" fill="url(#teal)" opacity="0.4"/>
      <circle cx="868" cy="936" r="22" fill="url(#warm)" opacity="0.4"/>
      <circle cx="800" cy="894" r="17" fill="url(#amber)" opacity="0.4"/>
      <circle cx="596" cy="938" r="20" fill="url(#amber)" opacity="0.36"/>
      <circle cx="528" cy="904" r="13" fill="url(#violet)" opacity="0.3"/>
      <circle cx="450" cy="942" r="16" fill="url(#warm)" opacity="0.3"/>
      <circle cx="372" cy="920" r="13" fill="url(#blue)" opacity="0.25"/>
      <circle cx="290" cy="954" r="17" fill="url(#amber)" opacity="0.28"/>
      <circle cx="196" cy="934" r="12" fill="url(#warm)" opacity="0.2"/>
      <circle cx="96" cy="956" r="14" fill="url(#amber)" opacity="0.22"/>
    </g>
    <g filter="url(#soft)">
      <circle cx="1404" cy="952" r="17" fill="#ffe2b4" opacity="0.68"/>
      <circle cx="1433" cy="952" r="17" fill="#ffe2b4" opacity="0.68"/>
      <circle cx="1296" cy="922" r="14" fill="#f0372b" opacity="0.68"/>
      <circle cx="1320" cy="922" r="14" fill="#f0372b" opacity="0.68"/>
      <circle cx="1150" cy="946" r="16" fill="#ffe2b4" opacity="0.62"/>
      <circle cx="1177" cy="946" r="16" fill="#ffe2b4" opacity="0.62"/>
      <circle cx="1010" cy="926" r="13" fill="#f0372b" opacity="0.57"/>
      <circle cx="1032" cy="926" r="13" fill="#f0372b" opacity="0.57"/>
      <circle cx="884" cy="954" r="15" fill="#ffe2b4" opacity="0.52"/>
      <circle cx="910" cy="954" r="15" fill="#ffe2b4" opacity="0.52"/>
      <circle cx="742" cy="920" r="13" fill="#f0372b" opacity="0.47"/>
      <circle cx="764" cy="920" r="13" fill="#f0372b" opacity="0.47"/>
      <circle cx="640" cy="950" r="14" fill="#ffe2b4" opacity="0.43"/>
      <circle cx="664" cy="950" r="14" fill="#ffe2b4" opacity="0.43"/>
      <circle cx="486" cy="924" r="12" fill="#f0372b" opacity="0.37"/>
      <circle cx="506" cy="924" r="12" fill="#f0372b" opacity="0.37"/>
      <circle cx="336" cy="948" r="14" fill="#ffe2b4" opacity="0.31"/>
      <circle cx="360" cy="948" r="14" fill="#ffe2b4" opacity="0.31"/>
      <circle cx="214" cy="922" r="12" fill="#f0372b" opacity="0.26"/>
      <circle cx="234" cy="922" r="12" fill="#f0372b" opacity="0.26"/>
    </g>
  </svg>

  <!-- 中間壓暗，留給文字 -->
  <rect width="100%" height="100%" fill="url(#calm)"/>

  <!-- 玻璃上的霧和細水珠 -->
  <rect width="100%" height="100%" filter="url(#fog)" opacity="0.07"/>
  <g mask="url(#edges)">
    <rect width="100%" height="100%" fill="#9fb2c6" opacity="0.1"/>
    <svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round">
      <use href="#mist-s" stroke="#a9bdd4" stroke-opacity="0.3" stroke-width="2.4"/><use href="#mist-s" x="-0.432" y="-0.48" stroke="#e6f0fa" stroke-opacity="0.6" stroke-width="0.9"/>
      <use href="#mist-m" stroke="#a9bdd4" stroke-opacity="0.3" stroke-width="4.2"/><use href="#mist-m" x="-0.756" y="-0.8400000000000001" stroke="#e6f0fa" stroke-opacity="0.6" stroke-width="1.5"/>
      <use href="#mist-l" stroke="#a9bdd4" stroke-opacity="0.3" stroke-width="6.6"/><use href="#mist-l" x="-1.188" y="-1.32" stroke="#e6f0fa" stroke-opacity="0.6" stroke-width="2.4"/>
    </svg>
  </g>

  <!-- 大顆的水珠 -->
  <g opacity="0.6">
    <svg x="34%" y="17%" overflow="visible"><use href="#round-cool" transform="scale(0.45)"/></svg>
    <svg x="58%" y="31%" overflow="visible"><use href="#squat-cool" transform="scale(0.5)"/></svg>
    <svg x="43%" y="56%" overflow="visible"><use href="#round-cool" transform="scale(0.4)"/></svg>
    <svg x="27%" y="70%" overflow="visible"><use href="#round-cool" transform="scale(0.45)"/></svg>
  </g>
  <g>
    <svg x="91.2%" y="91.5%" overflow="visible"><use href="#round-cool" transform="scale(0.69)"/></svg>
    <svg x="96.2%" y="99.7%" overflow="visible"><use href="#round-cool" transform="scale(0.83)"/></svg>
    <svg x="81%" y="85%" overflow="visible"><use href="#tall-glow" transform="scale(0.48)"/></svg>
    <svg x="82.7%" y="4.5%" overflow="visible"><use href="#tall-cool" transform="scale(0.43)"/></svg>
    <svg x="100%" y="57.7%" overflow="visible"><use href="#round-cool" transform="scale(1.28)"/></svg>
    <svg x="97.2%" y="83.6%" overflow="visible"><use href="#squat-cool" transform="scale(0.84)"/></svg>
    <svg x="82.6%" y="29%" overflow="visible"><use href="#round-cool" transform="scale(0.37)"/></svg>
    <svg x="99.9%" y="15.4%" overflow="visible"><use href="#tall-cool" transform="scale(0.59)"/></svg>
    <svg x="95.4%" y="61.4%" overflow="visible"><use href="#round-glow" transform="scale(0.41)"/></svg>
    <svg x="78.7%" y="23.9%" overflow="visible"><use href="#tall-cool" transform="scale(1)"/></svg>
    <svg x="93.4%" y="7.2%" overflow="visible"><use href="#round-cool" transform="scale(0.4)"/></svg>
    <svg x="94.8%" y="54.3%" overflow="visible"><use href="#tall-glow" transform="scale(0.37)"/></svg>
    <svg x="87.1%" y="53%" overflow="visible"><use href="#tall-cool" transform="scale(0.49)"/></svg>
    <svg x="78.4%" y="82.4%" overflow="visible"><use href="#round-glow" transform="scale(0.59)"/></svg>
    <svg x="79.6%" y="93.6%" overflow="visible"><use href="#round-cool" transform="scale(1.26)"/></svg>
    <svg x="78.3%" y="63.4%" overflow="visible"><use href="#round-cool" transform="scale(0.62)"/></svg>
    <svg x="86.5%" y="88.5%" overflow="visible"><use href="#squat-glow" transform="scale(0.43)"/></svg>
    <svg x="84.8%" y="64.2%" overflow="visible"><use href="#round-cool" transform="scale(0.65)"/></svg>
    <svg x="81.3%" y="55.7%" overflow="visible"><use href="#round-cool" transform="scale(1.23)"/></svg>
    <svg x="82.7%" y="74.7%" overflow="visible"><use href="#squat-glow" transform="scale(1.03)"/></svg>
    <svg x="98%" y="74.6%" overflow="visible"><use href="#round-glow" transform="scale(0.82)"/></svg>
    <svg x="96.3%" y="42%" overflow="visible"><use href="#round-cool" transform="scale(0.36)"/></svg>
    <svg x="88.2%" y="85.2%" overflow="visible"><use href="#squat-cool" transform="scale(0.38)"/></svg>
    <svg x="79.2%" y="6.7%" overflow="visible"><use href="#round-cool" transform="scale(0.37)"/></svg>
    <svg x="97%" y="46.4%" overflow="visible"><use href="#squat-glow" transform="scale(0.63)"/></svg>
    <svg x="85.8%" y="82.2%" overflow="visible"><use href="#round-cool" transform="scale(0.77)"/></svg>
    <svg x="88.2%" y="96.9%" overflow="visible"><use href="#round-glow" transform="scale(1.1)"/></svg>
    <svg x="99.2%" y="92.8%" overflow="visible"><use href="#squat-cool" transform="scale(0.75)"/></svg>
    <svg x="79.3%" y="13.9%" overflow="visible"><use href="#tall-cool" transform="scale(0.63)"/></svg>
    <svg x="82.3%" y="39.6%" overflow="visible"><use href="#squat-cool" transform="scale(0.38)"/></svg>
    <svg x="80%" y="32.6%" overflow="visible"><use href="#squat-cool" transform="scale(0.35)"/></svg>
    <svg x="99.6%" y="40.9%" overflow="visible"><use href="#squat-cool" transform="scale(0.45)"/></svg>
    <svg x="78.1%" y="39.5%" overflow="visible"><use href="#round-cool" transform="scale(0.88)"/></svg>
    <svg x="89%" y="88.4%" overflow="visible"><use href="#round-cool" transform="scale(0.37)"/></svg>
    <svg x="98.5%" y="67.8%" overflow="visible"><use href="#tall-cool" transform="scale(0.36)"/></svg>
    <svg x="79.7%" y="0.5%" overflow="visible"><use href="#tall-cool" transform="scale(0.66)"/></svg>
    <svg x="86.9%" y="59.4%" overflow="visible"><use href="#round-glow" transform="scale(0.66)"/></svg>
    <svg x="92.5%" y="81.5%" overflow="visible"><use href="#round-glow" transform="scale(0.38)"/></svg>
    <svg x="88%" y="79.2%" overflow="visible"><use href="#round-cool" transform="scale(0.48)"/></svg>
    <svg x="99.4%" y="3.3%" overflow="visible"><use href="#round-cool" transform="scale(0.4)"/></svg>
    <svg x="99.6%" y="63.4%" overflow="visible"><use href="#round-glow" transform="scale(0.35)"/></svg>
    <svg x="79.5%" y="48.2%" overflow="visible"><use href="#tall-glow" transform="scale(0.66)"/></svg>
    <svg x="79.1%" y="18.5%" overflow="visible"><use href="#squat-cool" transform="scale(0.47)"/></svg>
    <svg x="81.5%" y="16.6%" overflow="visible"><use href="#round-cool" transform="scale(0.36)"/></svg>
    <svg x="90%" y="77.1%" overflow="visible"><use href="#squat-cool" transform="scale(0.36)"/></svg>
    <svg x="92.9%" y="0.3%" overflow="visible"><use href="#squat-cool" transform="scale(0.35)"/></svg>
    <svg x="99.5%" y="49.4%" overflow="visible"><use href="#tall-glow" transform="scale(0.5)"/></svg>
    <svg x="97%" y="52.3%" overflow="visible"><use href="#tall-cool" transform="scale(0.36)"/></svg>
    <svg x="81.5%" y="66.6%" overflow="visible"><use href="#round-glow" transform="scale(0.6)"/></svg>
    <svg x="99.8%" y="29.7%" overflow="visible"><use href="#round-cool" transform="scale(0.41)"/></svg>
    <svg x="78.1%" y="30.6%" overflow="visible"><use href="#round-cool" transform="scale(0.42)"/></svg>
    <svg x="84.1%" y="86.3%" overflow="visible"><use href="#round-glow" transform="scale(0.36)"/></svg>
    <svg x="85%" y="91%" overflow="visible"><use href="#tall-glow" transform="scale(0.36)"/></svg>
    <svg x="99.6%" y="6.9%" overflow="visible"><use href="#squat-cool" transform="scale(0.38)"/></svg>
    <svg x="99.3%" y="36.4%" overflow="visible"><use href="#round-cool" transform="scale(0.35)"/></svg>
    <svg x="6.1%" y="89%" overflow="visible"><use href="#round-glow" transform="scale(1.13)"/></svg>
    <svg x="57.2%" y="91.2%" overflow="visible"><use href="#squat-glow" transform="scale(0.74)"/></svg>
    <svg x="42.7%" y="99.7%" overflow="visible"><use href="#squat-glow" transform="scale(0.36)"/></svg>
    <svg x="46.6%" y="99.1%" overflow="visible"><use href="#tall-cool" transform="scale(0.37)"/></svg>
    <svg x="35.5%" y="87.5%" overflow="visible"><use href="#tall-cool" transform="scale(0.53)"/></svg>
    <svg x="18.3%" y="96%" overflow="visible"><use href="#squat-glow" transform="scale(0.89)"/></svg>
    <svg x="12.5%" y="90.9%" overflow="visible"><use href="#round-glow" transform="scale(0.8)"/></svg>
    <svg x="62.7%" y="99%" overflow="visible"><use href="#tall-glow" transform="scale(0.46)"/></svg>
    <svg x="25%" y="95.1%" overflow="visible"><use href="#tall-glow" transform="scale(0.4)"/></svg>
    <svg x="44.8%" y="87.9%" overflow="visible"><use href="#round-cool" transform="scale(0.49)"/></svg>
    <svg x="35.5%" y="97.8%" overflow="visible"><use href="#tall-glow" transform="scale(0.63)"/></svg>
    <svg x="66.3%" y="98.8%" overflow="visible"><use href="#squat-cool" transform="scale(0.67)"/></svg>
    <svg x="2.4%" y="98.2%" overflow="visible"><use href="#squat-cool" transform="scale(0.71)"/></svg>
    <svg x="63.2%" y="87.9%" overflow="visible"><use href="#round-cool" transform="scale(0.36)"/></svg>
    <svg x="71.1%" y="96.4%" overflow="visible"><use href="#tall-cool" transform="scale(0.52)"/></svg>
    <svg x="5.5%" y="95.6%" overflow="visible"><use href="#round-glow" transform="scale(0.59)"/></svg>
    <svg x="37.2%" y="91.4%" overflow="visible"><use href="#round-cool" transform="scale(0.38)"/></svg>
    <svg x="57.6%" y="97.2%" overflow="visible"><use href="#tall-glow" transform="scale(0.36)"/></svg>
    <svg x="41.9%" y="87.5%" overflow="visible"><use href="#squat-cool" transform="scale(0.43)"/></svg>
    <svg x="16.6%" y="90.3%" overflow="visible"><use href="#round-glow" transform="scale(0.39)"/></svg>
    <svg x="30.8%" y="88.8%" overflow="visible"><use href="#round-glow" transform="scale(0.43)"/></svg>
    <svg x="65.6%" y="83.5%" overflow="visible"><use href="#round-glow" transform="scale(0.82)"/></svg>
    <svg x="24.2%" y="84.3%" overflow="visible"><use href="#tall-cool" transform="scale(0.81)"/></svg>
    <svg x="51.5%" y="86.5%" overflow="visible"><use href="#round-cool" transform="scale(0.95)"/></svg>
    <svg x="75.4%" y="99.9%" overflow="visible"><use href="#round-glow" transform="scale(0.44)"/></svg>
    <svg x="42.7%" y="95.3%" overflow="visible"><use href="#round-glow" transform="scale(0.55)"/></svg>
    <svg x="13.2%" y="100%" overflow="visible"><use href="#tall-cool" transform="scale(0.85)"/></svg>
    <svg x="22.1%" y="90.6%" overflow="visible"><use href="#squat-glow" transform="scale(0.93)"/></svg>
    <svg x="29.5%" y="98.9%" overflow="visible"><use href="#squat-glow" transform="scale(0.36)"/></svg>
    <svg x="18.2%" y="83.8%" overflow="visible"><use href="#tall-cool" transform="scale(1.11)"/></svg>
    <svg x="51%" y="96%" overflow="visible"><use href="#tall-glow" transform="scale(0.89)"/></svg>
    <svg x="67.5%" y="91.9%" overflow="visible"><use href="#round-glow" transform="scale(0.86)"/></svg>
    <svg x="39.5%" y="99.6%" overflow="visible"><use href="#round-glow" transform="scale(0.35)"/></svg>
    <svg x="24.8%" y="99.5%" overflow="visible"><use href="#round-cool" transform="scale(0.48)"/></svg>
    <svg x="30.1%" y="83.4%" overflow="visible"><use href="#squat-glow" transform="scale(0.66)"/></svg>
    <svg x="0.4%" y="89.8%" overflow="visible"><use href="#squat-glow" transform="scale(0.62)"/></svg>
    <svg x="30.2%" y="93.4%" overflow="visible"><use href="#tall-glow" transform="scale(0.45)"/></svg>
    <svg x="39.3%" y="94.5%" overflow="visible"><use href="#squat-glow" transform="scale(0.51)"/></svg>
    <svg x="34%" y="85.8%" overflow="visible"><use href="#round-glow" transform="scale(0.38)"/></svg>
    <svg x="57.8%" y="85.5%" overflow="visible"><use href="#round-glow" transform="scale(0.9)"/></svg>
    <svg x="10.3%" y="95.4%" overflow="visible"><use href="#squat-glow" transform="scale(0.45)"/></svg>
    <svg x="39.8%" y="85.3%" overflow="visible"><use href="#squat-glow" transform="scale(0.46)"/></svg>
    <svg x="48.1%" y="90.6%" overflow="visible"><use href="#round-cool" transform="scale(0.84)"/></svg>
    <svg x="25.3%" y="0.4%" overflow="visible"><use href="#tall-cool" transform="scale(0.35)"/></svg>
    <svg x="41%" y="0.7%" overflow="visible"><use href="#round-cool" transform="scale(0.73)"/></svg>
    <svg x="74.1%" y="1.1%" overflow="visible"><use href="#round-cool" transform="scale(0.4)"/></svg>
    <svg x="51.1%" y="2.3%" overflow="visible"><use href="#squat-cool" transform="scale(0.42)"/></svg>
    <svg x="62.8%" y="4.9%" overflow="visible"><use href="#round-cool" transform="scale(0.36)"/></svg>
    <svg x="70.4%" y="3.5%" overflow="visible"><use href="#round-cool" transform="scale(0.45)"/></svg>
    <svg x="42.7%" y="5.7%" overflow="visible"><use href="#round-cool" transform="scale(0.46)"/></svg>
    <svg x="11.4%" y="2.1%" overflow="visible"><use href="#squat-cool" transform="scale(0.46)"/></svg>
    <svg x="16.7%" y="0.8%" overflow="visible"><use href="#round-cool" transform="scale(0.43)"/></svg>
    <svg x="53.3%" y="6.5%" overflow="visible"><use href="#round-cool" transform="scale(0.54)"/></svg>
    <svg x="0.8%" y="82.2%" overflow="visible"><use href="#round-glow" transform="scale(0.36)"/></svg>
    <svg x="5.8%" y="53.6%" overflow="visible"><use href="#round-glow" transform="scale(0.82)"/></svg>
    <svg x="0.2%" y="51.8%" overflow="visible"><use href="#squat-glow" transform="scale(0.35)"/></svg>
    <svg x="5.4%" y="82%" overflow="visible"><use href="#tall-cool" transform="scale(0.44)"/></svg>
    <svg x="0.3%" y="56.6%" overflow="visible"><use href="#squat-cool" transform="scale(0.4)"/></svg>
    <svg x="0.8%" y="48%" overflow="visible"><use href="#round-glow" transform="scale(0.79)"/></svg>
  </g>

  <!-- 滑過的水珠和擦痕 -->
  <g>
    <svg x="85.6%" y="47%" overflow="visible"><g class="run-0" opacity="1">
      <g class="wake-0" opacity="1">
        <path d="M0 -230C0.5 -156 6.0 -74 4.5 -6H-4.5C-3.0 -74 -4.9 -156 0 -230Z" fill="url(#trail)"/>
        <g fill="#cfdded" opacity="0.5"><circle cx="0.4" cy="-46" r="2.1"/><circle cx="0.2" cy="-74" r="1.0"/><circle cx="-0.1" cy="-107" r="0.9"/><circle cx="-0.4" cy="-125" r="1.2"/><circle cx="-0.7" cy="-169" r="1.8"/></g>
      </g>
      <use href="#tall-glow" transform="scale(1.25)"/>
    </g></svg>
    <svg x="91%" y="70%" overflow="visible"><g class="run-1" opacity="1">
      <g class="wake-1" opacity="1">
        <path d="M0 -330C-2.6 -224 9.5 -106 5.4 -7H-5.4C-1.3 -106 -9.1 -224 0 -330Z" fill="url(#trail)"/>
        <g fill="#cfdded" opacity="0.5"><circle cx="1.0" cy="-61" r="2.0"/><circle cx="0.4" cy="-118" r="2.5"/><circle cx="-0.5" cy="-157" r="2.2"/><circle cx="-1.7" cy="-223" r="1.4"/><circle cx="-0.9" cy="-310" r="2.0"/></g>
      </g>
      <use href="#tall-glow" transform="scale(1.5)"/>
    </g></svg>
    <svg x="96.4%" y="33%" overflow="visible"><g class="run-2" opacity="1">
      <g class="wake-2" opacity="1">
        <path d="M0 -210C6.8 -143 0.9 -67 4.0 -5H-4.0C-7.1 -67 2.1 -143 0 -210Z" fill="url(#trail)"/>
        <g fill="#cfdded" opacity="0.5"><circle cx="-0.8" cy="-36" r="1.3"/><circle cx="-0.7" cy="-52" r="0.7"/><circle cx="0.3" cy="-96" r="1.7"/><circle cx="1.4" cy="-151" r="1.1"/><circle cx="1.3" cy="-175" r="1.2"/></g>
      </g>
      <use href="#tall-cool" transform="scale(1.1)"/>
    </g></svg>
    <svg x="89%" y="19%" overflow="visible"><g class="run-3" opacity="1">
      <g class="wake-3" opacity="1">
        <path d="M0 -130C2.7 -88 2.7 -42 3.2 -4H-3.2C-3.8 -42 -1.2 -88 0 -130Z" fill="url(#trail)"/>
        <g fill="#cfdded" opacity="0.5"><circle cx="-0.1" cy="-33" r="0.7"/><circle cx="-0.0" cy="-53" r="1.3"/><circle cx="0.2" cy="-77" r="1.1"/><circle cx="0.2" cy="-88" r="0.9"/><circle cx="0.2" cy="-104" r="0.6"/></g>
      </g>
      <use href="#tall-cool" transform="scale(0.9)"/>
    </g></svg>
    <svg x="73.5%" y="88%" overflow="visible"><g class="run-4" opacity="1">
      <g class="wake-4" opacity="1">
        <path d="M0 -130C-0.6 -88 6.0 -42 4.0 -5H-4.0C-1.9 -42 -5.3 -88 0 -130Z" fill="url(#trail)"/>
        <g fill="#cfdded" opacity="0.5"><circle cx="0.5" cy="-31" r="1.7"/><circle cx="-0.1" cy="-57" r="0.9"/><circle cx="-0.6" cy="-75" r="0.7"/><circle cx="-0.9" cy="-108" r="1.7"/></g>
      </g>
      <use href="#tall-glow" transform="scale(1.1)"/>
    </g></svg>
    <svg x="3.2%" y="78%" overflow="visible"><g class="run-5" opacity="1">
      <g class="wake-5" opacity="1">
        <path d="M0 -120C-4.7 -82 7.9 -38 3.2 -4H-3.2C1.4 -38 -8.6 -82 0 -120Z" fill="url(#trail)"/>
        <g fill="#cfdded" opacity="0.5"><circle cx="1.1" cy="-27" r="1.4"/><circle cx="0.4" cy="-43" r="1.1"/><circle cx="-0.4" cy="-54" r="1.4"/><circle cx="-1.5" cy="-72" r="1.1"/><circle cx="-2.1" cy="-84" r="1.1"/><circle cx="-1.5" cy="-107" r="0.6"/></g>
      </g>
      <use href="#tall-cool" transform="scale(0.9)"/>
    </g></svg>
  </g>
</svg>`
