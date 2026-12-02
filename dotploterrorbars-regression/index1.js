const svg = d3.select("#chart");
const width = +svg.attr("width");
const height = +svg.attr("height");
const margin = { top: 40, right: 200, bottom: 60, left: 120 };

// Confidence levels
const confidenceLevels = [0.80, 0.95, 0.99];

// Opacity degradation: lower CI = higher opacity
const opacities = {
  0.80: 0.5,
  0.95: 0.35,
  0.99: 0.25
};

// ============================================================================
// Statistical Functions
// ============================================================================

/**
 * Calculate mean of an array
 */
function calculateMean(values) {
  return d3.mean(values);
}

/**
 * Calculate standard deviation
 * σ = sqrt(Σ(xi - x̄)² / (n-1))
 */
function calculateStdDev(values) {
  const mean = d3.mean(values);
  const n = values.length;
  const variance = d3.sum(values, v => Math.pow(v - mean, 2)) / (n - 1);
  return Math.sqrt(variance);
}

/**
 * Calculate standard error
 * SE = σ / sqrt(n)
 */
function calculateStdError(values) {
  const stdDev = calculateStdDev(values);
  return stdDev / Math.sqrt(values.length);
}

/**
 * Calculate confidence interval using t-distribution
 * CI = mean ± t(α/2, n-1) × SE
 */
function calculateConfidenceInterval(values, confidenceLevel = 0.95) {
  const mean = calculateMean(values);
  const se = calculateStdError(values);
  const n = values.length;
  const df = n - 1;
  const alpha = 1 - confidenceLevel;
  
  // Get t-value using jStat
  const tValue = jStat.studentt.inv(1 - alpha / 2, df);
  
  const margin = tValue * se;
  
  return {
    mean: mean,
    lower: mean - margin,
    upper: mean + margin,
    se: se,
    stdDev: calculateStdDev(values),
    n: n
  };
}

// ============================================================================
// Data Processing and Visualization
// ============================================================================

d3.csv("iris.csv").then((data) => {
  // Parse data and clean species names
  data.forEach((d) => {
    d.sepalLength = +d.sepalLength;
    d.species = d.species.replace(/"/g, "");
  });

  // Group by species
  const speciesGroups = d3.groups(data, d => d.species);

  // Prepare stats for each species and each CI
  const speciesStats = speciesGroups.map(([species, values]) => {
    const sepalLengths = values.map(v => v.sepalLength);
    const n = sepalLengths.length;
    const mean = d3.mean(sepalLengths);
    const std = d3.deviation(sepalLengths);
    const se = std / Math.sqrt(n);

    // Compute CIs for all levels
    const ciData = confidenceLevels.map(level => {
      const alpha = 1 - level;
      const tValue = jStat.studentt.inv(1 - alpha / 2, n - 1);
      const margin = tValue * se;
      return {
        level,
        lower: mean - margin,
        upper: mean + margin
      };
    });

    return { species, mean, std, se, n, ciData };
  });

  // ===============================================
  // Scales
  // ===============================================
  const x = d3.scaleLinear()
    .domain([
      d3.min(speciesStats, d => d3.min(d.ciData, c => c.lower)) * 0.95,
      d3.max(speciesStats, d => d3.max(d.ciData, c => c.upper)) * 1.05
    ])
    .range([margin.left, width - margin.right]);

  const y = d3.scaleBand()
    .domain(speciesStats.map(d => d.species))
    .range([margin.top, height - margin.bottom])
    .padding(0.5);

  // X-axis
  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x));

  // Y-axis
  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y));

  // Title
  svg.append("text")
    .attr("x", width / 2)
    .attr("y", 25)
    .attr("text-anchor", "middle")
    .style("font-size", "16px")
    .style("font-weight", "bold")
    .text("Mean Sepal Length by Species with Confidence Intervals");

  // Axis labels
  svg.append("text")
    .attr("x", width / 2)
    .attr("y", height - 15)
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .text("Sepal Length (cm)");

  svg.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", 20)
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .text("Species");

  // ===============================================
  // Draw confidence intervals (degraded opacity)
  // ===============================================
  speciesStats.forEach(d => {
    // Sort CIs smallest first (80% → 99%) so widest is drawn first
    d.ciData.sort((a, b) => a.level - b.level).forEach(ci => {
      svg.append("line")
        .attr("x1", x(ci.lower))
        .attr("x2", x(ci.upper))
        .attr("y1", y(d.species) + y.bandwidth() / 2)
        .attr("y2", y(d.species) + y.bandwidth() / 2)
        .attr("stroke", "#9370DB")
        .attr("stroke-width", 4)
        .attr("opacity", opacities[ci.level]);
    });
  });

  // Draw mean points on top
  svg.selectAll("circle.mean")
    .data(speciesStats)
    .enter()
    .append("circle")
    .attr("class", "mean")
    .attr("cx", d => x(d.mean))
    .attr("cy", d => y(d.species) + y.bandwidth() / 2)
    .attr("r", 6)
    .attr("fill", "orange");

  // ===============================================
  // Legend
  // ===============================================
  const legendX = width - margin.right + 20;
  const legendY = margin.top;

  const legend = svg.append("g")
    .attr("transform", `translate(${legendX}, ${legendY})`);

  legend.append("circle")
    .attr("cx", 10)
    .attr("cy", 0)
    .attr("r", 6)
    .attr("fill", "orange");

  legend.append("text")
    .attr("x", 20)
    .attr("y", 5)
    .style("font-size", "11px")
    .text("Mean Sepal Length");

  confidenceLevels.forEach((level, i) => {
    const yOffset = 25 + i * 25;
    legend.append("line")
      .attr("x1", 0)
      .attr("x2", 30)
      .attr("y1", yOffset)
      .attr("y2", yOffset)
      .attr("stroke", "#9370DB")
      .attr("stroke-width", 4)
      .attr("opacity", opacities[level]);

    legend.append("text")
      .attr("x", 35)
      .attr("y", yOffset + 5)
      .style("font-size", "11px")
      .text(`CI ${(level * 100).toFixed(0)}%`);
  });

 
});
