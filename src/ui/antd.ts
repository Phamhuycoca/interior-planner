import type { ThemeConfig } from 'antd';
import { createStyles } from 'antd-style';

const primary = '#0f766e';

export const plannerTheme = {
  token: { colorPrimary: primary, borderRadius: 8, fontSize: 14 },
} satisfies ThemeConfig;

export const useShellStyles = createStyles(({ token }) => ({
  app: { height: '100%', '--planner-primary': token.colorPrimary },
  drawerBody: { '&&&&': { padding: 0 } },
}));

export const useUiStyles = createStyles(({ token }) => ({
  grow: { flex: 1 },
  block: { display: 'block' },
  actions: { marginTop: token.sizeSM },
  alert: { marginTop: token.sizeXS },
  inlineActions: { marginTop: 6 },
  divider: { margin: '0 2px', height: 20 },
  flush: { '&&&&': { margin: 0 } },
  panelTitle: { margin: '0 0 8px' },
  sectionTitle: { margin: '14px 0 8px' },
  subsectionTitle: { margin: '16px 0 8px' },
  caption: { fontSize: token.fontSizeSM },
  price: { fontSize: token.fontSizeSM, color: token.colorPrimary },
  note: { display: 'block', fontSize: token.fontSizeSM },
  fieldNote: { display: 'block', marginTop: 6, fontSize: token.fontSizeSM },
  fullWidth: { width: '100%' },
  numberInput: { flex: 1, minWidth: 0 },
  compactBody: { '&&&&': { padding: 6 } },
}));

export const useCatalogStyles = createStyles(({ token }) => ({
  addButton: { margin: '10px 0 4px' },
  modelHelp: { display: 'block', margin: '4px 0 8px', fontSize: token.fontSizeSM },
  inlineLink: { '&&&&': { padding: 0, height: 'auto' } },
  orientationField: { margin: '10px 0 0' },
  groupTitle: { display: 'block', margin: '14px 0 6px', fontSize: token.fontSizeSM, textTransform: 'uppercase', letterSpacing: '.04em' },
  card: { userSelect: 'none' },
  cardBody: { '&&&&': { padding: token.sizeXS } },
}));

export const usePropertyStyles = createStyles(({ token }) => ({
  vertexHelp: { display: 'block', fontSize: token.fontSizeSM, margin: '2px 0 6px' },
  rowHeader: { marginBottom: token.sizeXXS },
  edgeTitle: { display: 'block', margin: '12px 0 6px' },
  spacer: { height: token.sizeXS },
  shapeHelp: { display: 'block', fontSize: token.fontSizeSM, margin: '6px 0' },
  customRoom: { display: 'block', marginTop: 6 },
  partitionHeader: { marginTop: token.size },
  partitionHelp: { display: 'block', fontSize: token.fontSizeSM, margin: '4px 0 6px' },
  firstEndpoint: { marginTop: token.sizeXXS / 2 },
  secondEndpoint: { marginTop: token.sizeXXS },
  colorSection: { margin: '8px 0 4px' },
  regionHelp: { display: 'block', fontSize: token.fontSizeSM, marginBottom: 6 },
  roomPaint: { margin: '12px 0 4px' },
  paintTitle: { display: 'block', marginBottom: 6 },
  paintRow: { marginBottom: 6 },
  paintLabel: { width: 90, color: '#475569', fontSize: 13 },
  moduleName: { display: 'block', marginBottom: token.sizeXS },
  moduleActions: { margin: '2px 0 6px' },
  templateBody: { '&&&&': { padding: 6, textAlign: 'center' } },
  selectedVertex: { '&&&&': { borderColor: token.colorPrimary, boxShadow: '0 0 0 1px ' + token.colorPrimary } },
  selectedPartition: { '&&&&': { borderColor: '#d97706', boxShadow: '0 0 0 1px #d97706' } },
}));

export const useTemplateStyles = createStyles(({ token }) => ({
  includeItems: { margin: '8px 0', fontSize: token.fontSizeSM },
  actions: { marginTop: 10 },
}));
