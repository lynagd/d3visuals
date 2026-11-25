const main = (container) => {
  d3.csv('./penguins.csv', d3.autoType).then((data) => {
    // 1. Variables numériques = lignes ET colonnes de la matrice
    const keys = ['bill_length_mm', 'bill_depth_mm', 'flipper_length_mm', 'body_mass_g'];

    // 2. Nettoyage : on enlève les lignes avec valeurs manquantes
    const clean = data.filter((d) => keys.every((k) => d[k] != null && !isNaN(d[k])));

    // 3. Couleurs par espèce (rien en dur : espèces lues depuis le dataset)
    const species = [...new Set(clean.map((d) => d.species))];
    const color = d3.scaleOrdinal().domain(species).range(['#4e79a7', '#f28e2b', '#59a14f']);

    // 4. Dimensions
    const n = keys.length;
    const cell = 240;
    const gap = 45;
    const inner = cell - gap;
    const margin = { top: 20, right: 20, bottom: 40, left: 50 };
    const width = margin.left + n * cell + margin.right;
    const height = margin.top + n * cell + margin.bottom;

    const svg = d3
      .select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    // 5. Une échelle par variable (x : gauche->droite, y : bas->haut)
    const xScale = {};
    const yScale = {};
    keys.forEach((k) => {
      const ext = d3.extent(clean, (d) => d[k]);
      xScale[k] = d3.scaleLinear().domain(ext).nice().range([0, inner]);
      yScale[k] = d3.scaleLinear().domain(ext).nice().range([inner, 0]);
    });

    // 6. Une cellule par paire (ligne i = variable en y, colonne j = variable en x)
    keys.forEach((ky, i) => {
      keys.forEach((kx, j) => {
        const g = svg
          .append('g')
          .attr('transform', `translate(${margin.left + j * cell},${margin.top + i * cell})`);

        // axes
        g.append('g')
          .attr('transform', `translate(0,${inner})`)
          .call(d3.axisBottom(xScale[kx]).ticks(4));
        g.append('g').call(d3.axisLeft(yScale[ky]).ticks(4));

        // points (si kx === ky, tous les points sont sur la diagonale y = x)
        g.selectAll('circle')
          .data(clean)
          .join('circle')
          .attr('cx', (d) => xScale[kx](d[kx]))
          .attr('cy', (d) => yScale[ky](d[ky]))
          .attr('r', 2.5)
          .attr('fill', (d) => color(d.species))
          .attr('fill-opacity', 0.8);

        // nom de la variable en y (première colonne seulement)
        if (j === 0) {
          g.append('text')
            .attr('transform', 'rotate(-90)')
            .attr('x', -inner / 2)
            .attr('y', -38)
            .attr('text-anchor', 'middle')
            .attr('font-size', 11)
            .text(ky);
        }
        // nom de la variable en x (dernière ligne seulement)
        if (i === n - 1) {
          g.append('text')
            .attr('x', inner / 2)
            .attr('y', inner + 36)
            .attr('text-anchor', 'middle')
            .attr('font-size', 11)
            .text(kx);
        }
      });
    });

    // 7. Légende (en haut à droite)
    const legend = svg
      .append('g')
      .attr('transform', `translate(${width - 75},${margin.top})`);
    legend
      .selectAll('g')
      .data(species)
      .join('g')
      .attr('transform', (d, i) => `translate(0,${i * 22})`)
      .each(function (d) {
        d3.select(this).append('rect').attr('width', 16).attr('height', 16).attr('fill', color(d));
        d3.select(this).append('text').attr('x', 24).attr('y', 13).attr('font-size', 13).text(d);
      });
  });
};