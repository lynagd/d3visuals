const svg = d3.select("#chart");
const width = +svg.attr("width");
const height = +svg.attr("height");
const margin = { top: 60, right: 40, bottom: 60, left: 80 };

// Confidence levels to display
const confidenceLevels = [0.80, 0.95, 0.99];
const colors = {
  0.80: "#6baed6",
  0.95: "#9ecae1", 
  0.99: "#c6dbef"
};

// ============================================================================
// OLS Regression Functions
// ============================================================================

/**
 * Calculate Ordinary Least Squares (OLS) regression
 * β₁ = Σ(xi - x̄)(yi - ȳ) / Σ(xi - x̄)²
 * β₀ = ȳ - β₁x̄
 * Returns: { slope, intercept, predictions, residuals, r2, mse, se, n, xMean, sxx }
 */
function calculateOLS(data, xKey, yKey) {
  const n = data.length;
  
  // Calculate means: x̄ and ȳ
  const xMean = d3.mean(data, d => d[xKey]);
  const yMean = d3.mean(data, d => d[yKey]);
  
  // Calculate β₁ (slope)
  // β₁ = Σ(xi - x̄)(yi - ȳ) / Σ(xi - x̄)²
  let numerator = 0;   // Σ(xi - x̄)(yi - ȳ)
  let denominator = 0; // Σ(xi - x̄)² = Sxx
  
  data.forEach(d => {
    const xDiff = d[xKey] - xMean;
    const yDiff = d[yKey] - yMean;
    numerator += xDiff * yDiff;
    denominator += xDiff * xDiff;
  });
  
  const slope = numerator / denominator;      // β₁
  const intercept = yMean - slope * xMean;    // β₀ = ȳ - β₁x̄
  
  // Calculate predictions and residuals
  const predictions = data.map(d => ({
    x: d[xKey],
    y: d[yKey],
    predicted: slope * d[xKey] + intercept,
    residual: d[yKey] - (slope * d[xKey] + intercept)
  }));
  
  // Calculate Sum of Squared Residuals (SSR) and Total Sum of Squares (SST)
  const ssr = d3.sum(predictions, d => d.residual * d.residual);
  const sst = d3.sum(data, d => Math.pow(d[yKey] - yMean, 2));
  
  // R-squared
  const r2 = 1 - (ssr / sst);
  
  // Mean Squared Error (MSE) - σ²
  const mse = ssr / (n - 2);
  
  // Standard Error (SE) - σ
  const se = Math.sqrt(mse);
  
  // Calculate Sxx for confidence band calculations
  const sxx = denominator;
  
  return {
    slope,        // β₁
    intercept,    // β₀
    predictions,
    residuals: predictions.map(p => p.residual),
    r2,
    mse,
    se,
    n,
    xMean,
    sxx
  };
}

/**
 * Calculate t-value from t-distribution using jStat library
 * alpha: significance level (e.g., 0.05 for 95% confidence)
 * df: degrees of freedom
 */
function getTValue(df, alpha) {
  // Using jStat to get the t-value for two-tailed test
  // jStat.studentt.inv(probability, degrees of freedom)
  // For a two-tailed test with confidence level (1-alpha), we need alpha/2 in each tail
  return jStat.studentt.inv(1 - alpha / 2, df);
}

/**
 * Calculate confidence bands for the regression line
 * Based on Chapter 5 formulas (pages 8-11)
 * 
 * Formula: ŷ ± t(α/2, n-2) * SE * sqrt(1/n + (x - x̄)²/Sxx)
 */
function calculateConfidenceBands(ols, xValues, confidenceLevel) {
  const alpha = 1 - confidenceLevel;
  const tValue = getTValue(ols.n - 2, alpha);
  
  return xValues.map(x => {
    const predicted = ols.slope * x + ols.intercept;
    
    // Standard error of the fitted value
    // SE(ŷ) = σ * sqrt(1/n + (x - x̄)²/Sxx)
    const sePredict = ols.se * Math.sqrt(
      1 / ols.n + 
      Math.pow(x - ols.xMean, 2) / ols.sxx
    );
    
    // Confidence interval
    const margin = tValue * sePredict;
    
    return {
      x: x,
      predicted: predicted,
      lower: predicted - margin,
      upper: predicted + margin,
      margin: margin
    };
  });
}

/**
 * Calculate prediction intervals (wider than confidence bands)
 * Formula: ŷ ± t(α/2, n-2) * SE * sqrt(1 + 1/n + (x - x̄)²/Sxx)
 */
function calculatePredictionBands(ols, xValues, confidenceLevel) {
  const alpha = 1 - confidenceLevel;
  const tValue = getTValue(ols.n - 2, alpha);
  
  return xValues.map(x => {
    const predicted = ols.slope * x + ols.intercept;
    
    // Standard error for prediction
    // SE(prediction) = σ * sqrt(1 + 1/n + (x - x̄)²/Sxx)
    const sePrediction = ols.se * Math.sqrt(
      1 + 1 / ols.n + 
      Math.pow(x - ols.xMean, 2) / ols.sxx
    );
    
    const margin = tValue * sePrediction;
    
    return {
      x: x,
      predicted: predicted,
      lower: predicted - margin,
      upper: predicted + margin
    };
  });
}

// ============================================================================
// Visualization
// ============================================================================

d3.csv("Boston_marathon_winning_times_since_1897_768_87.csv").then((data) => {
  data.forEach((d) => {
    d.year = +d.time;
    d.value = +d.value;
  });

  // Calculate OLS regression
  const ols = calculateOLS(data, "year", "value");
  
  // Create scales
  const x = d3.scaleLinear()
    .domain(d3.extent(data, (d) => d.year))
    .range([margin.left, width - margin.right]);

  const y = d3.scaleLinear()
    .domain(d3.extent(data, (d) => d.value))
    .range([height - margin.bottom, margin.top]);

  // Generate x values for smooth confidence bands
  const xExtent = d3.extent(data, d => d.year);
  const xValues = d3.range(xExtent[0], xExtent[1] + 1, 1);
  
  // Calculate confidence bands for all three levels: 80%, 95%, 99%
  const allBands = confidenceLevels.map((level) => ({
    level: level,
    color: colors[level],
    bands: calculateConfidenceBands(ols, xValues, level)
  }));
  
  // Draw confidence bands from narrowest to widest (80% -> 95% -> 99%) so widest is drawn first
  allBands.forEach(({ level, color, bands }, idx) => {
    // Draw confidence band area with consistent opacity
    const area = d3.area()
      .x(d => x(d.x))
      .y0(d => y(d.lower))
      .y1(d => y(d.upper));
    
    svg.append("path")
      .datum(bands)
      .attr("d", area)
      .attr("fill", color)
      .attr("stroke", "none")
      .attr("opacity", 0.8);
  });
  
  // Draw regression line
  svg.append("line")
    .attr("x1", x(xExtent[0]))
    .attr("y1", y(ols.slope * xExtent[0] + ols.intercept))
    .attr("x2", x(xExtent[1]))
    .attr("y2", y(ols.slope * xExtent[1] + ols.intercept))
    .attr("stroke", "#005b96")
    .attr("stroke-width", 2.5);

  // Draw data points
  svg.selectAll("circle")
    .data(data)
    .enter()
    .append("circle")
    .attr("cx", (d) => x(d.year))
    .attr("cy", (d) => y(d.value))
    .attr("r", 4)
    .attr("fill", "#69b3a2")
    .attr("opacity", 0.7)
    .attr("stroke", "#fff")
    .attr("stroke-width", 1);

  // Add X axis
  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).ticks(10))
    .selectAll("text")
    .style("font-size", "12px");

  // Add Y axis
  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y))
    .selectAll("text")
    .style("font-size", "12px");

  // Add axis labels
  svg.append("text")
    .attr("x", width / 2)
    .attr("y", height - 15)
    .attr("text-anchor", "middle")
    .style("font-size", "16px")
    .style("font-weight", "bold")
    .text("Year");

  svg.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", 20)
    .attr("text-anchor", "middle")
    .style("font-size", "16px")
    .style("font-weight", "bold")
    .text("Winning Time (minutes)");
  
  // Add title
  svg.append("text")
    .attr("x", width / 2)
    .attr("y", 25)
    .attr("text-anchor", "middle")
    .style("font-size", "18px")
    .style("font-weight", "bold")
    .text("Linear Regression with 80%, 95%, 99% Confidence Bands");
  
  // Add legend for confidence bands (top right corner)
  const legend = svg.append("g")
    .attr("transform", `translate(${width - 120}, ${margin.top + 10})`);
  
  // Add confidence bands to legend (stacked vertically from 80% to 99%)
  confidenceLevels.forEach((level, i) => {
    const yOffset = i * 25;
    
    legend.append("rect")
      .attr("x", 0)
      .attr("y", yOffset)
      .attr("width", 40)
      .attr("height", 18)
      .attr("fill", colors[level])
      .attr("opacity", 0.8);
    
    legend.append("text")
      .attr("x", 45)
      .attr("y", yOffset + 13)
      .style("font-size", "13px")
      .style("font-weight", "500")
      .text(`${(level * 100).toFixed(0)}% CI`);
  });
  

});
