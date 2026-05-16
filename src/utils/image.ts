/**
 * 图片转 Base64 工具（兼容小程序 + H5）
 */
import Taro from '@tarojs/taro'

/**
 * 将本地图片路径转为 base64 data URI
 * 小程序：getFileSystemManager().readFile
 * H5：Canvas drawImage
 */
export async function imageToBase64(imagePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (Taro.getEnv() === Taro.ENV_TYPE.WEAPP) {
      const fs = Taro.getFileSystemManager()
      fs.readFile({
        filePath: imagePath,
        encoding: 'base64',
        success: (res) => {
          const ext = imagePath.split('.').pop()?.toLowerCase() ?? 'jpeg'
          const mimeMap: Record<string, string> = {
            png: 'image/png',
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            bmp: 'image/bmp',
          }
          const mime = mimeMap[ext] ?? 'image/jpeg'
          resolve(`data:${mime};base64,${res.data}`)
        },
        fail: (e) => reject(new Error(`图片读取失败: ${JSON.stringify(e)}`)),
      })
    } else {
      if (imagePath.startsWith('data:')) {
        resolve(imagePath)
        return
      }
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = img.width
          canvas.height = img.height
          canvas.getContext('2d')!.drawImage(img, 0, 0)
          resolve(canvas.toDataURL('image/jpeg', 0.8))
        } catch (e) {
          reject(new Error('Canvas 转换失败'))
        }
      }
      img.onerror = () => reject(new Error('图片加载失败'))
      img.src = imagePath
    }
  })
}
