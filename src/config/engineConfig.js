// src/config/engineConfig.js
// Configuration for Satya's Chess Engine

export const DEFAULT_ENGINE_PATH =
  import.meta.env?.VITE_ENGINE_PATH ||
  'C:\\Users\\NVSR REDDY\\Downloads\\Satyas-Chess-Engine-master\\Satyas-Chess-Engine-master\\build\\bin\\caissa.exe';

export const ENGINE_INFO = {
  name: "Satya's Chess Engine",
  author: 'Nallamilli Sri Venkat Satya Reddy',
};
