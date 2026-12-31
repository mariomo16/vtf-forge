const MIN_ZOOM = 0.01;
const MAX_ZOOM = 32;
const FIT_PADDING = 28;
const EDGE_VISIBILITY = 72;

export interface ViewTransform {
  scale: number;
  x: number;
  y: number;
}

export class ViewportController {
  stageWidth = $state(0);
  stageHeight = $state(0);
  mode = $state<'fit' | 'free'>('fit');
  scale = $state(1);
  x = $state(0);
  y = $state(0);

  setStageSize(width: number, height: number): void {
    this.stageWidth = width;
    this.stageHeight = height;
  }

  fitTransform(imageWidth: number, imageHeight: number): ViewTransform {
    if (this.stageWidth <= 0 || this.stageHeight <= 0) {
      return { scale: 1, x: 0, y: 0 };
    }

    const availableWidth = Math.max(1, this.stageWidth - FIT_PADDING * 2);
    const availableHeight = Math.max(1, this.stageHeight - FIT_PADDING * 2);
    const scale = Math.min(availableWidth / imageWidth, availableHeight / imageHeight);

    return {
      scale,
      x: (this.stageWidth - imageWidth * scale) / 2,
      y: (this.stageHeight - imageHeight * scale) / 2,
    };
  }

  getTransform(imageWidth: number, imageHeight: number): ViewTransform {
    if (this.mode === 'fit') return this.fitTransform(imageWidth, imageHeight);
    return { scale: this.scale, x: this.x, y: this.y };
  }

  showActual(imageWidth: number, imageHeight: number): void {
    this.mode = 'free';
    this.scale = 1;
    this.x = (this.stageWidth - imageWidth) / 2;
    this.y = (this.stageHeight - imageHeight) / 2;
    this.clampPosition(imageWidth, imageHeight);
  }

  zoomBy(factor: number, imageWidth: number, imageHeight: number): void {
    this.zoomAt(factor, this.stageWidth / 2, this.stageHeight / 2, imageWidth, imageHeight);
  }

  zoomAt(
    factor: number,
    centerX: number,
    centerY: number,
    imageWidth: number,
    imageHeight: number,
  ): void {
    const current = this.getTransform(imageWidth, imageHeight);
    const nextScale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current.scale * factor));
    const imagePointX = (centerX - current.x) / current.scale;
    const imagePointY = (centerY - current.y) / current.scale;

    this.mode = 'free';
    this.scale = nextScale;
    this.x = centerX - imagePointX * nextScale;
    this.y = centerY - imagePointY * nextScale;
    this.clampPosition(imageWidth, imageHeight);
  }

  panBy(deltaX: number, deltaY: number, imageWidth: number, imageHeight: number): void {
    const current = this.getTransform(imageWidth, imageHeight);
    this.mode = 'free';
    this.scale = current.scale;
    this.x = current.x + deltaX;
    this.y = current.y + deltaY;
    this.clampPosition(imageWidth, imageHeight);
  }

  clampPosition(imageWidth: number, imageHeight: number): void {
    const renderedWidth = imageWidth * this.scale;
    const renderedHeight = imageHeight * this.scale;

    const minX = EDGE_VISIBILITY - renderedWidth;
    const maxX = this.stageWidth - EDGE_VISIBILITY;
    const minY = EDGE_VISIBILITY - renderedHeight;
    const maxY = this.stageHeight - EDGE_VISIBILITY;

    this.x =
      minX <= maxX ? Math.min(maxX, Math.max(minX, this.x)) : (this.stageWidth - renderedWidth) / 2;
    this.y =
      minY <= maxY
        ? Math.min(maxY, Math.max(minY, this.y))
        : (this.stageHeight - renderedHeight) / 2;
  }
}
