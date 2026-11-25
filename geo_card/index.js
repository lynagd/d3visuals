d3.json("algeria.json").then(topoData => {
  const arcs = topoData.arcs;
  const transform = topoData.transform;

  const toCoordinates = (arc) => {
    let [x, y] = [0, 0];
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [
        x * transform.scale[0] + transform.translate[0],
        y * transform.scale[1] + transform.translate[1]
      ];
    });
  };

  const coordinates = arcs.map(toCoordinates);

  const svg = d3
    .select("body")
    .append("svg")
    .attr("width", 1200)
    .attr("height", 1400);

  const width = +svg.attr("width");
  const height = +svg.attr("height");

  const projection = d3.geoMercator()
    .scale(900) 
    .translate([width / 2, height / 2]);

  const colorScale = d3.scaleOrdinal(d3.schemeCategory10);

  const geometries = topoData.objects.countries?.geometries || topoData.objects.regions.geometries;

  const arcUsage = {};
  geometries.forEach(geometry => {
    geometry.arcs.flat().forEach(arcIndex => {
      const revArcIndex = -arcIndex - 1;
      arcUsage[arcIndex] = (arcUsage[arcIndex] || 0) + 1;
      arcUsage[revArcIndex] = (arcUsage[revArcIndex] || 0) + 1;
    });
  });

  const arcColors = {};
  let colorIndex = 0;
  Object.keys(arcUsage).forEach(arcIndex => {
    if (arcUsage[arcIndex] > 1) {
      arcColors[arcIndex] = colorScale(colorIndex++);
    }
  });

  svg.selectAll("path")
    .data(coordinates)
    .join("path")
    .attr("d", d => {
      const lineGenerator = d3.line()
        .x(d => projection(d)[0])
        .y(d => projection(d)[1]);
      return lineGenerator(d);
    })
    .style("fill", "none")
    .style("stroke", (d, i) => {
      return arcColors[i] || "black";
    })
    .style("stroke-width", "1.5px");

}).catch(error => {
  console.error("Error loading TopoJSON:", error);
});
