import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import cloud from 'd3-cloud';

function WordCloud({ words, width = 400, height = 300 }) {
  const svgRef = useRef();

  useEffect(() => {
    if (!words || words.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const layout = cloud()
      .size([width, height])
      .words(words.map(d => ({ text: d.text, size: d.size })))
      .padding(5)
      .rotate(() => ~~(Math.random() * 2) * 90)
      .font("Inter")
      .fontSize(d => d.size)
      .on("end", draw);

    layout.start();

    function draw(words) {
      const color = d3.scaleOrdinal(d3.schemeCategory10);

      svg
        .attr("width", width)
        .attr("height", height)
        .append("g")
        .attr("transform", `translate(${width / 2},${height / 2})`)
        .selectAll("text")
        .data(words)
        .enter().append("text")
        .style("font-size", d => `${d.size}px`)
        .style("font-family", "Inter")
        .style("fill", (d, i) => color(i))
        .attr("text-anchor", "middle")
        .attr("transform", d => `translate(${d.x},${d.y})rotate(${d.rotate})`)
        .text(d => d.text)
        .style("cursor", "pointer")
        .on("mouseover", function() {
          d3.select(this).style("opacity", 0.7);
        })
        .on("mouseout", function() {
          d3.select(this).style("opacity", 1);
        });
    }
  }, [words, width, height]);

  return (
    <div className="flex justify-center items-center">
      <svg ref={svgRef} className="border border-gray-200 rounded-lg"></svg>
    </div>
  );
}

export default WordCloud;