// Pinned atlas entries. Preserve existing codes when a model changes.
// Numeric codes keep the correct structure out of the report dialog before the answer.
export const atlasPage = 'ui-tools/anatomy-3d/index.html';
const codes = new Map([
  ['male/FJ1781', 'A-m-01'],
  ['male/FJ1830', 'A-m-02'],
  ['male/FJ1895', 'A-m-03'],
  ['male/FJ2541', 'A-m-04'],
  ['male/FJ2563', 'A-m-05'],
  ['male/FJ2564', 'A-m-06'],
  ['male/FJ3138', 'A-m-07'],
  ['male/FJ3139', 'A-m-08'],
  ['male/FJ3142', 'A-m-09'],
  ['male/FJ3145', 'A-m-10'],
  ['male/FJ3147', 'A-m-11'],
  ['male/FJ3149', 'A-m-12'],
  ['male/FJ3237', 'A-m-13'],
  ['male/FJ3259', 'A-m-14'],
  ['male/FJ3260', 'A-m-15'],
  ['male/FJ3262', 'A-m-16'],
  ['male/FJ3269', 'A-m-17'],
  ['male/FJ3275', 'A-m-18'],
  ['male/FJ3277', 'A-m-19'],
  ['male/FJ3279', 'A-m-20'],
  ['male/FJ3282', 'A-m-21'],
  ['male/FJ3286', 'A-m-22'],
  ['male/FJ3289', 'A-m-23'],
  ['male/FJ3349', 'A-m-24'],
  ['male/FJ3362', 'A-m-25'],
  ['male/FJ3365', 'A-m-26'],
  ['male/FJ3366', 'A-m-27'],
  ['male/FJ3368', 'A-m-28'],
  ['male/FJ3375', 'A-m-29'],
  ['male/FJ3381', 'A-m-30'],
  ['male/FJ3384', 'A-m-31'],
  ['male/FJ3387', 'A-m-32'],
  ['male/FJ3391', 'A-m-33'],
  ['male/FJ3393', 'A-m-34'],
  ['female/VH_F_left_ovary', 'A-f-01'],
  ['female/VH_F_right_ovary', 'A-f-02'],
  ['female/VH_F_trachea', 'A-f-03'],
  ['female/BP3D_FJ1781', 'A-f-04'],
  ['female/BP3D_FJ1830', 'A-f-05'],
  ['female/BP3D_FJ1895', 'A-f-06'],
  ['female/BP3D_FJ2563', 'A-f-07'],
  ['female/BP3D_FJ2564', 'A-f-08'],
  ['female/BP3D_FJ3145', 'A-f-09'],
  ['female/BP3D_FJ3147', 'A-f-10'],
  ['female/BP3D_FJ3149', 'A-f-11'],
  ['female/BP3D_FJ3237', 'A-f-12'],
  ['female/BP3D_FJ3259', 'A-f-13'],
  ['female/BP3D_FJ3260', 'A-f-14'],
  ['female/BP3D_FJ3262', 'A-f-15'],
  ['female/BP3D_FJ3269', 'A-f-16'],
  ['female/BP3D_FJ3275', 'A-f-17'],
  ['female/BP3D_FJ3277', 'A-f-18'],
  ['female/BP3D_FJ3279', 'A-f-19'],
  ['female/BP3D_FJ3282', 'A-f-20'],
  ['female/BP3D_FJ3286', 'A-f-21'],
  ['female/BP3D_FJ3289', 'A-f-22'],
  ['female/BP3D_FJ3349', 'A-f-23'],
  ['female/BP3D_FJ3362', 'A-f-24'],
  ['female/BP3D_FJ3365', 'A-f-25'],
  ['female/BP3D_FJ3366', 'A-f-26'],
  ['female/BP3D_FJ3368', 'A-f-27'],
  ['female/BP3D_FJ3375', 'A-f-28'],
  ['female/BP3D_FJ3381', 'A-f-29'],
  ['female/BP3D_FJ3384', 'A-f-30'],
  ['female/BP3D_FJ3387', 'A-f-31'],
  ['female/BP3D_FJ3391', 'A-f-32'],
  ['female/BP3D_FJ3393', 'A-f-33'],
  ['female/BP3D_FJ3148', 'A-f-34'],
]);
const points = new Set(codes.values());
export const atlasPoints = () => [...points];
export const atlasPoint = (model, part) => codes.get(model + '/' + part);
export const isAtlasPoint = (point, page) => page === atlasPage && points.has(point);

export function exercisePage(path) {
  if (typeof path !== 'string') return '';
  if (/(?:^|\/)ui-tools\/anatomy-3d\/(?:index\.html)?$/.test(path)) return atlasPage;
  if (/^(?:\/diasostiki-spoudi)?\/tools\/ecg-lab\/monitor\.html$/.test(path)) return 'mentor-ecg.html';
  return path.split('/').pop();
}
