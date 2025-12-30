
import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

interface MapFranceProps {
  onDepartmentClick: (code: string) => void;
  highlightedCode: string | null;
  correctCodes: string[];
  wrongCodes: string[];
}

const MapFrance: React.FC<MapFranceProps> = ({ 
  onDepartmentClick, 
  highlightedCode,
  correctCodes,
  wrongCodes 
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [geoData, setGeoData] = useState<any>(null);

  // Soft pastel color palette for departments
  const colorScale = d3.scaleOrdinal(d3.schemePastel1);

  useEffect(() => {
    d3.json('https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements-version-simplifiee.geojson')
      .then(data => {
        setGeoData(data);
      })
      .catch(err => console.error("Error loading GeoJSON", err));
  }, []);

  useEffect(() => {
    if (!geoData || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = 600;
    const height = 600;

    const projection = d3.geoConicConformal()
      .center([2.454071, 46.279229])
      .scale(2600)
      .translate([width / 2, height / 2]);

    const pathGenerator = d3.geoPath().projection(projection);

    const g = svg.append('g');

    g.selectAll('path')
      .data(geoData.features as any[])
      .enter()
      .append('path')
      .attr('d', pathGenerator as any)
      .attr('class', 'department-path')
      .attr('stroke', '#64748b')
      .attr('stroke-width', 0.5)
      .attr('fill', (d: any) => {
        const code = d.properties.code;
        if (highlightedCode === code) return '#3b82f6'; 
        if (correctCodes.includes(code)) return '#22c55e';
        if (wrongCodes.includes(code)) return '#ef4444';
        
        // Base colorful map logic (using first digit of code or randomish stable color)
        const regionId = code.substring(0, 1);
        return colorScale(regionId);
      })
      .style('opacity', (d: any) => {
        const code = d.properties.code;
        if (highlightedCode === code || correctCodes.includes(code) || wrongCodes.includes(code)) return 1;
        return 0.8;
      })
      .on('click', (event, d: any) => {
        onDepartmentClick(d.properties.code);
      })
      .append('title')
      .text((d: any) => `${d.properties.nom} (${d.properties.code})`);

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 8])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

  }, [geoData, highlightedCode, correctCodes, wrongCodes, colorScale]);

  return (
    <div className="w-full h-full min-h-[500px] flex items-center justify-center bg-slate-100 rounded-3xl shadow-inner border-4 border-white overflow-hidden relative">
      <svg 
        ref={svgRef} 
        viewBox="0 0 600 600" 
        className="w-full h-full max-w-[600px] max-h-[600px] cursor-grab active:cursor-grabbing transition-opacity duration-300"
      />
      <div className="absolute bottom-6 right-6 flex flex-col gap-2">
         <div className="bg-white/90 backdrop-blur px-3 py-1.5 rounded-full shadow-sm text-[10px] font-bold text-slate-500 uppercase tracking-tighter border border-slate-200">
           Interactif 2D
         </div>
      </div>
      <div className="absolute top-6 left-6 text-xs text-slate-400 bg-white/60 backdrop-blur px-3 py-1 rounded-full border border-white/40">
        Molette: Zoom • Glisser: Pan
      </div>
    </div>
  );
};

export default MapFrance;
