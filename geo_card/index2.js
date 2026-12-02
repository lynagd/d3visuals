const main = (container) => {
  d3.json('./algeria.json').then((topo) => {
    const geoms = topo.objects.countries.geometries; // 48 wilayas

    // ---- Decoupage en 4 regions selon le centroide de chaque wilaya ----
    const SPLIT = { lat: 33.45, lon: 4.75 }; // au nord de lat = "north", a l'est de lon = "east"
    const regionOf = (feature) => {
      const [lon, lat] = d3.geoCentroid(feature);
      return `${lat > SPLIT.lat ? 'north' : 'south'} ${lon > SPLIT.lon ? 'east' : 'west'}`;
    };

    const features = topojson.feature(topo, topo.objects.countries).features;
    const byRegion = d3.group(
      d3.range(features.length),
      (i) => regionOf(features[i])
    );

    // Une forme par region (les wilayas sont fusionnees : plus de frontieres internes)
    const regions = ['north east', 'north west', 'south east', 'south west'].map((name) => ({
      name,
      shape: topojson.merge(topo, Array.from(byRegion.get(name) ?? [], (i) => geoms[i])),
    }));

    const color = d3.scaleOrdinal()
      .domain(regions.map((r) => r.name))
      .range(['#2e8b57', '#d9661c', '#4f7a96', '#b5524c']);

    // ---- Dessin ----
    const width = window.innerWidth;
    const height = window.innerHeight;

    const svg = d3.select(container)
                  .selectAll('svg')
                  .data([null])
                  .join('svg')
                  .attr('width', width)
                  .attr('height', height);

    const all = { type: 'FeatureCollection', features };
    const projection = d3.geoMercator().fitExtent([[10, 10], [width * 0.78, height - 10]], all);
    const path = d3.geoPath(projection);

    svg.selectAll('.region')
       .data(regions)
       .join('path')
       .attr('class', 'region')
       .attr('d', (d) => path(d.shape))
       .attr('fill', (d) => color(d.name))
       .append('title')
       .text((d) => d.name);

    // ---- Legende ----
    const legend = svg.selectAll('.legend')
                      .data([null])
                      .join('g')
                      .attr('class', 'legend')
                      .attr('transform', `translate(${width * 0.82}, ${height * 0.27})`);

    const item = legend.selectAll('.item')
                       .data(regions)
                       .join('g')
                       .attr('class', 'item')
                       .attr('transform', (d, i) => `translate(0, ${i * 32})`);

    item.selectAll('rect').data((d) => [d]).join('rect')
        .attr('width', 22).attr('height', 22)
        .attr('fill', (d) => color(d.name));

    item.selectAll('text').data((d) => [d]).join('text')
        .attr('x', 32).attr('y', 17)
        .attr('font-family', 'serif').attr('font-size', '18px')
        .text((d) => d.name);
  }).catch((err) => {
    console.error(err);
    d3.select(container).html(`<p style="color:#d62728;font-family:sans-serif">
      Error: ${err.message}<br>Check that algeria.json is in the same folder (use a local server).</p>`);
  });
};

main(document.getElementById('container'));