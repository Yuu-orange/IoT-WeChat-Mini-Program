const config = require('../../config/local.js')

Page({
    data: {
        Temp: 0,
        Hum: 0,
        Led: false,
        Alarm: false,
        Feeding: 0,
        Water: 0
    },

    config: {
        Authorization: config.authorization,
        product_id: config.productId,
        device_name: config.deviceName,
        getinfo_url: `https://iot-api.heclouds.com/thingmodel/query-device-property?product_id=${config.productId}&device_name=${config.deviceName}`,
        setinfo_url: 'https://iot-api.heclouds.com/thingmodel/set-device-property'
    },

    /* ---------- 查询 ---------- */
    Onenet_GetInfo() {
        wx.request({
            url: this.config.getinfo_url,
            header: { 'Authorization': this.config.Authorization },
            method: 'GET',
            success: (res) => {
                if (!res.data || res.data.code !== 0) {
                    console.error('查询失败', res.data)
                    return
                }
                const list = res.data.data || []
                const get  = id => {
                    const it = list.find(v => v.identifier === id)
                    return it ? it.value : undefined
                }
                const toBool = v => v === true || v === 'true' || v === 1 || v === '1'

                this.setData({
                    Temp:  Number(get('Temp')) || 0,
                    Hum:   Number(get('Hum'))  || 0,
                    Led:   toBool(get('Led')),
                    Alarm: toBool(get('Alarm'))
                })
            },
            fail: err => console.error('查询请求失败', err)
        })
    },

    /* ---------- 下发 ---------- */
    Onenet_SetProp(params) {
        const body = {
            product_id: this.config.product_id,
            device_name: this.config.device_name,
            params: params
        }
    
        console.log('[SET] 请求体 =', JSON.stringify(body))
    
        return new Promise((resolve, reject) => {
            wx.request({
                url: this.config.setinfo_url,
                method: 'POST',
                header: {
                    'Authorization': this.config.Authorization,
                    'Content-Type': 'application/json'
                },
                data: JSON.stringify(body),        // 手动序列化，排除 wx 自动把对象转成表单的可能
                success: (res) => {
                    // 有时候返回的 data 是字符串而不是对象，先兜一下
                    let d = res.data
                    if (typeof d === 'string') {
                        try { d = JSON.parse(d) } catch (e) {}
                    }
                    console.log('[SET] statusCode =', res.statusCode)
                    console.log('[SET] response   =', d)
    
                    if (res.statusCode === 200 && d && d.code === 0) {
                        wx.showToast({ title: '设置成功', icon: 'success' })
                        resolve(d)
                    } else {
                        wx.showModal({                  // 用 modal 把错误显示出来，别用 toast 一闪而过
                            title: '设置失败',
                            content: `HTTP ${res.statusCode}\ncode = ${d && d.code}\nmsg = ${d && d.msg}`,
                            showCancel: false
                        })
                        reject(d)
                    }
                    this.Onenet_GetInfo()          // 无论成败都回读一次
                },
                fail: (err) => {
                    console.log('[SET] 网络失败 =', err)
                    wx.showModal({
                        title: '网络请求失败',
                        content: err.errMsg || JSON.stringify(err),
                        showCancel: false
                    })
                    reject(err)
                }
            })
        })
    },

    /* ---------- 开关事件 ---------- */
    onLedChange(e) {
        const on = e.detail.value
        this.setData({ Led: on })                  // 乐观更新，UI 不卡顿
        this.Onenet_SetProp({ Led: on }).catch(() => this.Onenet_GetInfo())
    },

    onAlarmChange(e) {
        const on = e.detail.value
        this.setData({ Alarm: on })
        this.Onenet_SetProp({ Alarm: on }).catch(() => this.Onenet_GetInfo())
    },

    onLoad() {
        this.Onenet_GetInfo()
        this.timer = setInterval(() => this.Onenet_GetInfo(), 5000)
    },
    onHide()   { if (this.timer) clearInterval(this.timer) },
    onUnload() { if (this.timer) clearInterval(this.timer) }
})