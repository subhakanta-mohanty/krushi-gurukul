# Krushi Gurukul

An interactive 3D agronomy classroom and farm simulation exported from Google AI Studio, built with React, TypeScript, and Vite.

## Project Overview

Krushi Gurukul combines 3D night-time agronomy scenes and ambient farm audio with simulation modules covering soil physics, crop cultivation, post-harvest handling, controlled-environment agriculture (CEA), caretaker workflows, and packhouse operations.

## Repository Structure

- `src/components/` — Main application UI and panels (`App.tsx`, `Header.tsx`, `ClassroomViewport.tsx`, `ClassroomQACard.tsx`, `LabControlsCard.tsx`, `ScientificLabPanel.tsx`, `WarehousePanel.tsx`, `CaretakerPanel.tsx`, `SecondaryViews.tsx`)
- `src/scene/` — 3D scene management, materials, overlays, and audio (`AgriSceneManager.ts`, `worldAndBotany3D.ts`, `ceaAgronomyAndEcology3D.ts`, `realismUpgrade3D.ts`, `packhouseWarehouse3D.ts`, `caretaker3D.ts`, `soilProfile3D.ts`, `scientificOverlays3D.ts`, `pbrMaterials.ts`, `farmAmbienceAudio.ts`)
- `src/simulation/` — Domain logic and physics models (`soilPhysics.ts`, `cropCultivation.ts`, `advancedAgronomy.ts`, `postHarvestPhysics.ts`, `caretakerSystem.ts`)
- `src/data/` — Agronomic reference data (`agronomyData.ts`)
- `src/types/` — TypeScript definitions (`classroom.ts`)
- `design/` — Initial prompt and design reference (`design/prompt.txt`, `design/Krushi_Gurukul___3D_Classroom__Night_Agronomy_.html`)

## Local Setup

1. Extract the repository and open a terminal in the project root.
2. Review `.env.example` and configure any required local environment variables.
3. Install dependencies:
   ```bash
   npm install
