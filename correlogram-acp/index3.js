// ===== Graph 2: PCA loadings plot (feature vectors in PC1/PC2 space) =====
const style = document.createElement('style');
style.textContent = `
    body { margin: 0; background: #fff; font-family: "Times New Roman", serif; }
    svg text { font-family: "Times New Roman", serif; }
    .axis-label { font-size: 18px; }
    .feature-label { font-size: 12px; }
`;
document.head.appendChild(style);

const margin = { top: 40, right: 60, bottom: 80, left: 80 };
const width = 1200 - margin.left - margin.right;
const height = 650 - margin.top - margin.bottom;

function performPCA(data, features) {
    const n = data.length, m = features.length;
    const X = data.map(d => features.map(f => +d[f]));

    const means = [], stds = [];
    for (let j = 0; j < m; j++) {
        const col = X.map(r => r[j]);
        means.push(d3.mean(col));
        stds.push(d3.deviation(col));
    }
    const XStd = X.map(r => r.map((v, j) => (v - means[j]) / stds[j]));

    const cov = numeric.dot(numeric.transpose(XStd), XStd)
        .map(r => r.map(v => v / (n - 1)));

    const eig = numeric.eig(cov);
    const vals = eig.lambda.x, vecs = eig.E.x;
    const order = vals.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v).map(o => o.i);
    const sortedVecs = order.map(i => vecs.map(row => row[i]));

    // Loadings = eigenvector components (same sign flip as the scatter plot)
    return {
        loadingsPC1: sortedVecs[0].map(v => -v),
        loadingsPC2: sortedVecs[1].map(v => -v)
    };
}

d3.csv("glass.csv").then(raw => {
    const features = ['RI', 'Na', 'Mg', 'Al', 'Si', 'K', 'Ca', 'Ba', 'Fe'];
    const pca = performPCA(raw, features);
    const loadings = features.map((f, i) => ({
        name: f, x: pca.loadingsPC1[i], y: pca.loadingsPC2[i]
    }));
    createLoadingsPlot(loadings);
}).catch(err => {
    console.error(err);
    d3.select("#container").append("p").style("color", "red")
        .text("Error loading dataset: " + err.message);
});

function createLoadingsPlot(loadings) {
    const svg = d3.select("#container").append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([-1, 1]).range([0, width]);
    const yScale = d3.scaleLinear().domain([-1, 1]).range([height, 0]);
    const ticks = d3.range(-1, 1.01, 0.2);

    g.append("g").attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(xScale).tickValues(ticks).tickFormat(d3.format(".1f")))
        .style("font-size", "11px");
    g.append("g")
        .call(d3.axisLeft(yScale).tickValues(ticks).tickFormat(d3.format(".1f")))
        .style("font-size", "11px");

    g.append("text").attr("class", "axis-label")
        .attr("x", width / 2).attr("y", height + 55).attr("text-anchor", "middle").text("PC1");
    g.append("text").attr("class", "axis-label")
        .attr("transform", "rotate(-90)").attr("x", -height / 2).attr("y", -50)
        .attr("text-anchor", "middle").text("PC2");

    // Vectors from the origin
    g.selectAll(".vector").data(loadings).enter().append("line")
        .attr("class", "vector")
        .attr("x1", xScale(0)).attr("y1", yScale(0))
        .attr("x2", d => xScale(d.x)).attr("y2", d => yScale(d.y))
        .attr("stroke", "#2a7f6f")
        .attr("stroke-width", 1.5);

    // Feature labels at the tip of each vector
    g.selectAll(".feature-label").data(loadings).enter().append("text")
        .attr("class", "feature-label")
        .attr("x", d => xScale(d.x) + (d.x >= 0 ? 5 : -5))
        .attr("y", d => yScale(d.y) + (d.y >= 0 ? -5 : 12))
        .attr("text-anchor", d => d.x >= 0 ? "start" : "end")
        .text(d => d.name);
}
