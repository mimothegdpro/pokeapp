# PokéVault 3D

Interactive 3D Pokémon TCG pack & booster box simulator with holographic GLSL shaders, walkable 3D PokéVault City & Card Shop, 600+ collectible Pokémon across 12 sets, Quests Hub, 6-Gym Battle Stadium, Mystery Capsules, PokéPhone companion, and rare-card summoning cutscenes.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build & GitHub Pages

```bash
npm run build
```

This repository includes `.github/workflows/deploy.yml` configured with relative `./` asset resolution (`vite.config.ts`). After pushing to `main`, enable **Settings → Pages → Build and deployment → Source: GitHub Actions** to publish live on GitHub Pages.
