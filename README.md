# Zoya

Zoya to darmowa, przyjazna dzieciom arena węża z klocków 3D. Bez logowania, bez reklam i bez konta.

Graj online: [https://l3mori.github.io/zoya/](https://l3mori.github.io/zoya/)

W grze zbierasz klejnoty, zjadasz mniejsze węże, wykonujesz misje, otwierasz skrzynie skarbów i uciekasz przed Królem Węży. Arena jest duża, z minimapą, tęczowym trybem combo, pierścieniami przyspieszenia i trzema światami. Jest też mapa przygody z krótkimi poziomami, gwiazdkami, czapkami i bossami. Są skórki, moce oraz darmowy sklep ulepszeń. Postęp zapisuje się w przeglądarce. Wolna arena zostaje obok przygody.

Na iPhonie możesz dodać Zoyę do ekranu początkowego i grać także offline.

## Sterowanie

- Telefon: połóż palec na arenie — wąż płynie prosto pod palec. Przycisk ⚡ przyspiesza.
- Komputer: ruszaj myszką, żeby wskazać cel, WASD albo strzałki, spacja do przyspieszenia.

## Uruchomienie

```bash
npm install
npm run dev
```

## Budowanie

```bash
npm run build
npm run preview
```

Gotowa strona trafia do `dist/` ze ścieżkami względnymi. Workflow `.github/workflows/ci.yml` sprawdza build na pull requestach. Workflow `.github/workflows/deploy-pages.yml` buduje grę i publikuje ją na GitHub Pages po wypchnięciu na `main`. Service worker dostaje nową nazwę cache przy każdym buildzie, więc po wdrożeniu telefon pobiera świeżą wersję.
