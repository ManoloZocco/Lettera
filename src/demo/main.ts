/**
 * The entry of the demo build (vite-plugin-demo.ts puts it in the page in
 * place of src/main.tsx). Modules run in import order: the in-browser backend
 * answers Tauri's commands before the app asks for anything.
 */
import "./setup";
import "../main";
