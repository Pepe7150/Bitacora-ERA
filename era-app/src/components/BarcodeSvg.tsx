import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  format?: 'CODE39' | 'CODE128';
  height?: number;
  displayValue?: boolean;
  className?: string;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  value,
  format = 'CODE128',
  height = 46,
  displayValue = true,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cleanValue = value.replace(/\*/g, '').trim();

  useEffect(() => {
    if (!svgRef.current || !cleanValue) return;
    try {
      JsBarcode(svgRef.current, cleanValue.toUpperCase(), {
        format,
        width: 1.7,
        height,
        displayValue,
        fontSize: 12,
        margin: 6,
        background: '#ffffff',
        lineColor: '#000000',
      });
    } catch {
      try {
        JsBarcode(svgRef.current, cleanValue, {
          format: 'CODE128',
          width: 1.7,
          height,
          displayValue,
          fontSize: 12,
          margin: 6,
          background: '#ffffff',
          lineColor: '#000000',
        });
      } catch {
        // Ignore unencodable string
      }
    }
  }, [cleanValue, format, height, displayValue]);

  if (!cleanValue) {
    return (
      <div className="rounded-lg border border-dashed border-slate-700 px-3 py-2 text-center text-xs text-slate-500">
        Sin N° de serie para código de barras
      </div>
    );
  }

  return (
    <div className={`inline-block rounded-lg bg-white p-1.5 ${className}`}>
      <svg ref={svgRef} className="max-w-full" />
    </div>
  );
};
