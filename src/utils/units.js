/**
 * 统一的绘制单位换算
 *
 * 控制界面中的"文字位置/文字间距"以 1/10 像素为单位存储，
 * 实际绘制时统一乘以 POSITION_SCALE 换算为像素。
 */
export const POSITION_SCALE = 10;
