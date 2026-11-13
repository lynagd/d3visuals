const main = async (container) => {
  const margin = { top: 20, right: 20, bottom: 60, left: 50 };
  const width = 1000 - margin.left - margin.right;
  const height = 1000 - margin.top - margin.bottom; 

  const svg = d3.select(container)
    .append("svg")
    .attr("width", width + margin.left + margin.right)
    .attr("height", height + margin.top + margin.bottom)
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const data = await d3.csv("glass.csv");

  const variables = Object.keys(data[0]).filter(key => key !== "Type");

  const correlations = [];
  for (let i = 0; i < variables.length; i++) {
    for (let j = 0; j < variables.length; j++) {
      const x = variables[i];
      const y = variables[j];
      const corr = calculateCorrelation(data, x, y);
      correlations.push({ x, y, value: corr });
    }
  }

  const color = d3.scaleSequential(d3.interpolateCool) // Smooth gradient from red to blue
    .domain([-1, 1]);

  const size = d3.scaleLinear()
    .domain([0, 1])
    .range([10, 30]); 

  const cellSize = 70; 
  const padding = 40; 

  const flipY = (index) => cellSize * (variables.length - 1) - index * cellSize + padding;

  correlations.forEach((d) => {
    const xIndex = variables.indexOf(d.x);
    const yIndex = variables.indexOf(d.y);

    const cx = padding + xIndex * cellSize;
    const cy = flipY(yIndex);

    if (xIndex < yIndex) {
      svg.append("circle")
        .attr("cx", cx)
        .attr("cy", cy)
        .attr("r", size(Math.abs(d.value)))
        .attr("fill", color(d.value))
        .attr("stroke", "black")
        .attr("stroke-width", 0.25);
    }
  });

  variables.forEach((variable, i) => {
    if (i === 0) return;

    svg.append("text")
      .attr("x", padding - 30)
      .attr("y", flipY(i))
      .text(variable)
      .attr("font-size", "14px")
      .attr("text-anchor", "end")
      .attr("alignment-baseline", "middle");
  });

  variables.forEach((variable, i) => {
    if (i === variables.length - 1) return;

    svg.append("text")
      .attr("x", padding + i * cellSize)
      .attr("y", padding - 40)
      .text(variable)
      .attr("font-size", "14px")
      .attr("text-anchor", "middle");
  });

  const defs = svg.append("defs");
  const gradient = defs
    .append("linearGradient")
    .attr("id", "color-gradient")
    .attr("x1", "0%")
    .attr("x2", "100%")
    .attr("y1", "0%")
    .attr("y2", "0%");

  gradient.append("stop").attr("offset", "0%").attr("stop-color", d3.interpolateCool(0));
  gradient.append("stop").attr("offset", "50%").attr("stop-color", d3.interpolateCool(0.5));
  gradient.append("stop").attr("offset", "100%").attr("stop-color", d3.interpolateCool(1));

  const gradientWidth = width / 3;
  const gradientHeight = 25;
  const gradientX = width - gradientWidth - 200;
  const gradientY = height - gradientHeight - 200;

  svg.append("rect")
    .attr("x", gradientX)
    .attr("y", gradientY)
    .attr("width", gradientWidth)
    .attr("height", gradientHeight)
    .style("fill", "url(#color-gradient)");

  const scale = d3.scaleLinear().domain([-1, 1]).range([gradientX, gradientX + gradientWidth]);

  const axis = d3.axisBottom(scale).ticks(5);

  svg.append("g")
    .attr("transform", `translate(0, ${gradientY + gradientHeight + 5})`)
    .call(axis);

  function calculateCorrelation(data, var1, var2) {
    const mean1 = d3.mean(data, d => +d[var1]);
    const mean2 = d3.mean(data, d => +d[var2]);
    const numerator = d3.sum(data, d => (+d[var1] - mean1) * (+d[var2] - mean2));
    const denominator = Math.sqrt(
      d3.sum(data, d => Math.pow(+d[var1] - mean1, 2)) *
      d3.sum(data, d => Math.pow(+d[var2] - mean2, 2))
    );
    return numerator / denominator;
  }
};

const container = document.getElementById("container");
main(container);
