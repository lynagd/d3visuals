const style = document.createElement('style');
style.textContent = `
    body { margin: 0; background: #fff; font-family: "Times New Roman", serif; }
    svg text { font-family: "Times New Roman", serif; }
    .axis-label { font-size: 18px; }
    .legend text { font-size: 14px; }
`;
document.head.appendChild(style);

const margin = { top: 40, right: 60, bottom: 80, left: 80 };
const width = 1200 - margin.left - margin.right;
const height = 650 - margin.top - margin.bottom;

const types = [1, 2, 3, 5, 6, 7];
const colorScale = d3.scaleOrdinal()
    .domain(types)
    .range(['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b']);

const glassTypeNames = {
    1: 'building windows float processed',
    2: 'building windows non float processed',
    3: 'vehicle windows float processed',
    5: 'containers',
    6: 'tableware',
    7: 'headlamps'
};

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
    const sortedVecs = order.map(i => vecs.map(row => row[i])); // sortedVecs[k] = k-th PC

    return {
        pc1: numeric.dot(XStd, sortedVecs[0]),
        pc2: numeric.dot(XStd, sortedVecs[1])
    };
}

d3.csv("glass.csv").then(raw => {
    const features = ['RI', 'Na', 'Mg', 'Al', 'Si', 'K', 'Ca', 'Ba', 'Fe'];
    const pca = performPCA(raw, features);
    raw.forEach((d, i) => { d.PC1 = -pca.pc1[i]; d.PC2 = -pca.pc2[i]; });
    createPCAScatter(raw);
}).catch(err => {
    console.error(err);
    d3.select("#container").append("p").style("color", "red")
        .text("Error loading dataset: " + err.message);
});

function createPCAScatter(data) {
    const svg = d3.select("#container").append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain(d3.extent(data, d => d.PC1)).range([0, width]);
    const yScale = d3.scaleLinear().domain(d3.extent(data, d => d.PC2)).range([height, 0]);

    g.append("g").attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(xScale)).style("font-size", "12px");
    g.append("g").call(d3.axisLeft(yScale)).style("font-size", "12px");

    g.append("text").attr("class", "axis-label")
        .attr("x", width / 2).attr("y", height + 55).attr("text-anchor", "middle").text("PC1");
    g.append("text").attr("class", "axis-label")
        .attr("transform", "rotate(-90)").attr("x", -height / 2).attr("y", -50)
        .attr("text-anchor", "middle").text("PC2");

    g.selectAll(".point").data(data).enter().append("circle")
        .attr("class", "point")
        .attr("cx", d => xScale(d.PC1))
        .attr("cy", d => yScale(d.PC2))
        .attr("r", 5)
        .attr("fill", d => colorScale(+d.Type))
        .attr("opacity", 0.85);

    // Legend: square markers, top-right, full names
    const legend = g.append("g").attr("class", "legend")
        .attr("transform", `translate(${width - 330},10)`);
    types.forEach((t, i) => {
        const row = legend.append("g").attr("transform", `translate(0,${i * 20})`);
        row.append("rect").attr("width", 12).attr("height", 12).attr("fill", colorScale(t));
        row.append("text").attr("x", 20).attr("y", 11).text(glassTypeNames[t]);
    });
}
