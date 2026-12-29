/** A color scheme for all tabs, with the names of the settings it changes. */
export interface Preset {
  name: string;
  foreground: string;
  background: string;
  cursor?: string;
  bold?: string;
  activity?: string;
  palette?: string;
}

const solarized =
  "#073642,#dc322f,#859900,#b58900,#268bd2,#d33682,#2aa198,#eee8d5," +
  "#002b36,#cb4b16,#586e75,#657b83,#839496,#6c71c4,#93a1a1,#fdf6e3";

export const presets: Preset[] = [
  { name: "White on black", foreground: "#ffffff", background: "#000000" },
  { name: "Black on white", foreground: "#000000", background: "#ffffff" },
  { name: "Green on black", foreground: "#17f018", background: "#000000" },
  {
    name: "Dark pastels",
    foreground: "#dcdcdc",
    background: "#2c2c2c",
    cursor: "#dcdcdc",
    palette:
      "#3f3f3f,#705050,#60b48a,#dfaf8f,#9ab8d7,#dc8cc3,#8cd0d3,#dcdcdc," +
      "#709080,#dca3a3,#72d5a3,#f0dfaf,#94bff3,#ec93d3,#93e0e3,#ffffff"
  },
  {
    name: "Solarized dark",
    foreground: "#839496",
    background: "#002b36",
    cursor: "#93a1a1",
    bold: "#93a1a1",
    activity: "#dc322f",
    palette: solarized
  },
  {
    name: "Solarized light",
    foreground: "#073642",
    background: "#fdf6e3",
    cursor: "#073642",
    bold: "#073642",
    activity: "#dc322f",
    palette: solarized
  },
  {
    name: "Tango",
    foreground: "#ffffff",
    background: "#000000",
    palette:
      "#000000,#cc0000,#4e9a06,#c4a000,#3465a4,#75507b,#06989a,#d3d7cf," +
      "#555753,#ef2929,#8ae234,#fce94f,#739fcf,#ad7fa8,#34e2e2,#eeeeec"
  },
  {
    name: "XTerm",
    foreground: "#000000",
    background: "#ffffff",
    palette:
      "#000000,#cd0000,#00cd00,#cdcd00,#0000cd,#cd00cd,#00cdcd,#e5e5e5," +
      "#7f7f7f,#ff0000,#00ff00,#ffff00,#5c5cff,#ff00ff,#00ffff,#ffffff"
  }
];
