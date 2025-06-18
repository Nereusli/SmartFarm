import * as echarts from 'echarts';

export function ceshi1() {
  const myChart = echarts.init(document.getElementById('ceshi1'));

  const ydata = [
    { name: '白菜', value: 18 },
    { name: '西红柿', value: 16 },
    { name: '茄子', value: 15 },
    { name: '辣椒', value: 14 },
    { name: '大蒜', value: 10 },
    { name: '莴笋', value: 7.9 },
    { name: '洋芋', value: 6.7 },
    { name: '藕', value: 6 },
    { name: '豌豆', value: 4.5 },
    { name: '玉米', value: 3 },
  ];
  const color = [
    '#8d7fec',
    '#5085f2',
    '#e75fc3',
    '#f87be2',
    '#f2719a',
    '#fca4bb',
    '#f59a8f',
    '#fdb301',
    '#57e7ec',
    '#cf9ef1',
  ];
  const xdata = ['白菜', '西红柿', '茄子', '辣椒', '大蒜', '莴笋', '洋芋', '藕', '豌豆', '玉米'];

  const option = {
    color: color,
    legend: {
      orient: 'vertical',
      x: 'left',
      top: 'center',
      left: '53%',
      bottom: '0%',
      data: xdata,
      itemWidth: 8,
      itemHeight: 8,
      textStyle: { color: '#fff' },
      formatter: function (name) {
        return '' + name;
      },
    },
    series: [
      {
        type: 'pie',
        clockwise: false,
        minAngle: 2,
        radius: ['20%', '60%'],
        center: ['30%', '45%'],
        avoidLabelOverlap: false,
        itemStyle: {
          normal: {
            borderColor: '#ffffff',
            borderWidth: 1,
          },
        },
        label: {
          normal: {
            show: false,
            position: 'center',
            formatter: '{text|{b}}\n{c} ({d}%)',
            rich: {
              text: {
                color: '#fff',
                fontSize: 14,
                align: 'center',
                verticalAlign: 'middle',
                padding: 8,
              },
              value: {
                color: '#8693F3',
                fontSize: 24,
                align: 'center',
                verticalAlign: 'middle',
              },
            },
          },
          emphasis: {
            show: true,
            textStyle: { fontSize: 24 },
          },
        },
        data: ydata,
      },
    ],
  };

  myChart.setOption(option);

  myChart.on('click', function (param) {
    alert(
      "更多模板，关注公众号【DreamCoders】\n回复'BigDataView'即可获取\n或前往Gitee下载 https://gitee.com/iGaoWei/big-data-view"
    );
    setTimeout(function () {
      location.href = 'https://gitee.com/iGaoWei/big-data-view';
    }, 20000);
  });

  setTimeout(function () {
    myChart.on('mouseover', function (params) {
      if (params.name === ydata[0].name) {
        myChart.dispatchAction({
          type: 'highlight',
          seriesIndex: 0,
          dataIndex: 0,
        });
      } else {
        myChart.dispatchAction({
          type: 'downplay',
          seriesIndex: 0,
          dataIndex: 0,
        });
      }
    });

    myChart.on('mouseout', function () {
      myChart.dispatchAction({
        type: 'highlight',
        seriesIndex: 0,
        dataIndex: 0,
      });
    });

    myChart.dispatchAction({
      type: 'highlight',
      seriesIndex: 0,
      dataIndex: 0,
    });
  }, 1000);

  myChart.currentIndex = -1;

  setInterval(function () {
    const dataLen = option.series[0].data.length;
    myChart.dispatchAction({
      type: 'downplay',
      seriesIndex: 0,
      dataIndex: myChart.currentIndex,
    });
    myChart.currentIndex = (myChart.currentIndex + 1) % dataLen;
    myChart.dispatchAction({
      type: 'highlight',
      seriesIndex: 0,
      dataIndex: myChart.currentIndex,
    });
  }, 1000);

  window.addEventListener('resize', function () {
    myChart.resize();
  });
}

export function ceshi2() {
  const myChart = echarts.init(document.getElementById('ceshi2'));

  const option = {
    tooltip: { trigger: 'axis' },
    toolbox: {
      show: true,
      feature: {
        mark: { show: true },
        dataView: { show: true, readOnly: false },
        magicType: { show: true, type: ['line', 'bar'] },
        restore: { show: true },
        saveAsImage: { show: true },
      },
    },
    grid: {
      top: 'middle',
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true,
    },
    legend: {
      data: ['产量', '种植面积', '同比增加', '平均产量'],
      textStyle: { color: '#fff' },
    },
    xAxis: [
      {
        type: 'category',
        data: [
          '1月',
          '2月',
          '3月',
          '4月',
          '5月',
          '6月',
          '7月',
          '8月',
          '9月',
          '10月',
          '11月',
          '12月',
        ],
        axisLabel: {
          show: true,
          textStyle: { color: '#ebf8ac' },
        },
        axisLine: {
          lineStyle: { color: '#01FCE3' },
        },
      },
    ],
    yAxis: [
      {
        type: 'value',
        name: '产量',
        axisLabel: {
          formatter: '{value} 吨',
          textStyle: { color: '#2EC7C9' },
        },
        axisLine: {
          lineStyle: { color: '#01FCE3' },
        },
      },
      {
        type: 'value',
        name: '种植面积',
        axisLabel: {
          formatter: '{value} 亩',
          textStyle: { color: '#2EC7C9' },
        },
      },
    ],
    series: [
      {
        name: '产量',
        type: 'bar',
        itemStyle: {
          normal: {
            barBorderRadius: 5,
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#00FFE3' },
              { offset: 1, color: '#4693EC' },
            ]),
          },
        },
        data: [2.0, 4.9, 7.0, 23.2, 25.6, 76.7, 135.6, 162.2, 32.6, 20.0, 6.4, 3.3],
      },
      {
        name: '种植面积',
        type: 'bar',
        itemStyle: {
          normal: {
            barBorderRadius: 5,
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#C1B2EA' },
              { offset: 1, color: '#8362C6' },
            ]),
          },
        },
        data: [2.6, 5.9, 9.0, 26.4, 28.7, 70.7, 175.6, 182.2, 48.7, 18.8, 6.0, 2.3],
      },
      {
        name: '同比增加',
        type: 'line',
        yAxisIndex: 1,
        data: [2.0, 2.2, 3.3, 4.5, 6.3, 10.2, 20.3, 23.4, 23.0, 16.5, 12.0, 6.2],
        lineStyle: {
          normal: {
            width: 5,
            color: {
              type: 'linear',
              colorStops: [
                { offset: 0, color: '#AAF487' },
                { offset: 0.4, color: '#47D8BE' },
                { offset: 1, color: '#47D8BE' },
              ],
              globalCoord: false,
            },
            shadowColor: 'rgba(71,216,190, 0.5)',
            shadowBlur: 10,
            shadowOffsetY: 7,
          },
        },
        itemStyle: {
          normal: {
            color: '#AAF487',
            borderWidth: 10,
            borderColor: '#AAF487',
          },
        },
        smooth: true,
      },
      {
        name: '平均产量',
        type: 'line',
        yAxisIndex: 1,
        data: [4.0, 3.2, 2.3, 5.5, 4.3, 11.2, 15.3, 22.4, 21.0, 13.5, 12.0, 10.2],
        lineStyle: {
          normal: {
            width: 5,
            color: {
              type: 'linear',
              colorStops: [
                { offset: 0, color: '#F8B854' },
                { offset: 0.4, color: '#DE801C' },
                { offset: 1, color: '#DE801C' },
              ],
              globalCoord: false,
            },
            shadowColor: 'rgba(71,216,190, 0.5)',
            shadowBlur: 10,
            shadowOffsetY: 7,
          },
        },
        itemStyle: {
          normal: {
            color: '#F7AD3E',
            borderWidth: 10,
            borderColor: '#F7AD3E',
          },
        },
        smooth: true,
      },
    ],
  };

  myChart.setOption(option);
  window.addEventListener('resize', function () {
    myChart.resize();
  });
}