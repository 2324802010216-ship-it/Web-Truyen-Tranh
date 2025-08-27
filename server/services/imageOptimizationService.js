const sharp = require('sharp');
const fs = require('fs').promises;
const path = require('path');

class ImageOptimizationService {
  constructor() {
    this.supportedFormats = ['jpeg', 'jpg', 'png', 'webp', 'avif'];
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    this.outputDir = path.join(__dirname, '../../uploads/optimized');
    this.thumbnailSizes = {
      small: { width: 150, height: 200 },
      medium: { width: 300, height: 400 },
      large: { width: 600, height: 800 }
    };
    
    this.initializeOutputDirectory();
  }

  async initializeOutputDirectory() {
    try {
      await fs.access(this.outputDir);
    } catch {
      await fs.mkdir(this.outputDir, { recursive: true });
      console.log('📁 Created optimized images directory');
    }
  }

  // ===== CORE OPTIMIZATION METHODS =====

  async optimizeImage(inputPath, options = {}) {
    try {
      const {
        quality = 80,
        width = null,
        height = null,
        format = 'webp',
        progressive = true,
        removeMetadata = true
      } = options;

      // Validate input file
      await this.validateImageFile(inputPath);

      // Get file info
      const inputInfo = await sharp(inputPath).metadata();
      const filename = path.basename(inputPath, path.extname(inputPath));
      const outputPath = path.join(this.outputDir, `${filename}-optimized.${format}`);

      // Create sharp instance
      let pipeline = sharp(inputPath);

      // Remove metadata if requested
      if (removeMetadata) {
        pipeline = pipeline.rotate(); // Auto-rotate based on EXIF and remove metadata
      }

      // Resize if dimensions provided
      if (width || height) {
        pipeline = pipeline.resize(width, height, {
          fit: 'cover',
          position: 'center'
        });
      }

      // Apply format-specific optimizations
      switch (format.toLowerCase()) {
        case 'jpeg':
        case 'jpg':
          pipeline = pipeline.jpeg({
            quality,
            progressive,
            mozjpeg: true
          });
          break;
        
        case 'png':
          pipeline = pipeline.png({
            quality,
            progressive,
            compressionLevel: 9,
            adaptiveFiltering: true
          });
          break;
        
        case 'webp':
          pipeline = pipeline.webp({
            quality,
            progressive,
            effort: 6
          });
          break;
        
        case 'avif':
          pipeline = pipeline.avif({
            quality,
            effort: 9
          });
          break;
      }

      // Execute optimization
      const outputInfo = await pipeline.toFile(outputPath);

      // Calculate compression ratio
      const inputSize = inputInfo.size || (await fs.stat(inputPath)).size;
      const compressionRatio = ((inputSize - outputInfo.size) / inputSize * 100).toFixed(2);

      console.log(`🖼️ Image optimized: ${compressionRatio}% reduction (${this.formatBytes(inputSize)} → ${this.formatBytes(outputInfo.size)})`);

      return {
        originalPath: inputPath,
        optimizedPath: outputPath,
        originalSize: inputSize,
        optimizedSize: outputInfo.size,
        compressionRatio: parseFloat(compressionRatio),
        format: outputInfo.format,
        width: outputInfo.width,
        height: outputInfo.height
      };

    } catch (error) {
      console.error('Image optimization error:', error);
      throw new Error(`Failed to optimize image: ${error.message}`);
    }
  }

  // ===== THUMBNAIL GENERATION =====

  async generateThumbnails(inputPath, customSizes = {}) {
    try {
      await this.validateImageFile(inputPath);

      const sizes = { ...this.thumbnailSizes, ...customSizes };
      const filename = path.basename(inputPath, path.extname(inputPath));
      const thumbnails = {};

      for (const [sizeName, dimensions] of Object.entries(sizes)) {
        const outputPath = path.join(this.outputDir, `${filename}-${sizeName}.webp`);

        const outputInfo = await sharp(inputPath)
          .resize(dimensions.width, dimensions.height, {
            fit: 'cover',
            position: 'center'
          })
          .webp({
            quality: 85,
            effort: 6
          })
          .toFile(outputPath);

        thumbnails[sizeName] = {
          path: outputPath,
          width: outputInfo.width,
          height: outputInfo.height,
          size: outputInfo.size,
          url: `/uploads/optimized/${path.basename(outputPath)}`
        };
      }

      console.log(`📐 Generated ${Object.keys(thumbnails).length} thumbnails for ${filename}`);

      return thumbnails;

    } catch (error) {
      console.error('Thumbnail generation error:', error);
      throw new Error(`Failed to generate thumbnails: ${error.message}`);
    }
  }

  // ===== BULK OPERATIONS =====

  async optimizeBatch(inputPaths, options = {}) {
    const results = [];
    const errors = [];

    console.log(`🔄 Starting batch optimization of ${inputPaths.length} images...`);

    for (let i = 0; i < inputPaths.length; i++) {
      const inputPath = inputPaths[i];
      
      try {
        console.log(`Processing ${i + 1}/${inputPaths.length}: ${path.basename(inputPath)}`);
        
        const result = await this.optimizeImage(inputPath, options);
        results.push(result);
        
      } catch (error) {
        console.error(`Failed to process ${inputPath}:`, error.message);
        errors.push({
          path: inputPath,
          error: error.message
        });
      }
    }

    console.log(`✅ Batch optimization complete: ${results.length} success, ${errors.length} errors`);

    return {
      successful: results,
      errors,
      summary: {
        total: inputPaths.length,
        successful: results.length,
        failed: errors.length,
        totalSizeBefore: results.reduce((sum, r) => sum + r.originalSize, 0),
        totalSizeAfter: results.reduce((sum, r) => sum + r.optimizedSize, 0),
        averageCompression: results.length > 0 
          ? (results.reduce((sum, r) => sum + r.compressionRatio, 0) / results.length).toFixed(2)
          : 0
      }
    };
  }

  // ===== PROGRESSIVE IMAGE LOADING =====

  async generateProgressiveImages(inputPath) {
    try {
      await this.validateImageFile(inputPath);

      const filename = path.basename(inputPath, path.extname(inputPath));
      const images = {};

      // Low quality placeholder (blur-up)
      const placeholderPath = path.join(this.outputDir, `${filename}-placeholder.webp`);
      await sharp(inputPath)
        .resize(20, null, { fit: 'inside' })
        .blur(2)
        .webp({ quality: 20 })
        .toFile(placeholderPath);

      images.placeholder = {
        path: placeholderPath,
        url: `/uploads/optimized/${path.basename(placeholderPath)}`
      };

      // Progressive sizes
      const progressiveSizes = [
        { name: 'low', width: 400, quality: 60 },
        { name: 'medium', width: 800, quality: 75 },
        { name: 'high', width: 1200, quality: 85 }
      ];

      for (const size of progressiveSizes) {
        const outputPath = path.join(this.outputDir, `${filename}-${size.name}.webp`);
        
        await sharp(inputPath)
          .resize(size.width, null, { 
            fit: 'inside',
            withoutEnlargement: true 
          })
          .webp({ 
            quality: size.quality,
            effort: 6 
          })
          .toFile(outputPath);

        images[size.name] = {
          path: outputPath,
          url: `/uploads/optimized/${path.basename(outputPath)}`,
          width: size.width
        };
      }

      console.log(`🌊 Generated progressive images for ${filename}`);

      return images;

    } catch (error) {
      console.error('Progressive image generation error:', error);
      throw new Error(`Failed to generate progressive images: ${error.message}`);
    }
  }

  // ===== IMAGE ANALYSIS =====

  async analyzeImage(inputPath) {
    try {
      const metadata = await sharp(inputPath).metadata();
      const stats = await fs.stat(inputPath);

      // Calculate aspect ratio
      const aspectRatio = metadata.width / metadata.height;

      // Determine orientation
      let orientation = 'square';
      if (aspectRatio > 1.1) {
        orientation = 'landscape';
      } else if (aspectRatio < 0.9) {
        orientation = 'portrait';
      }

      // Calculate image quality score (basic heuristic)
      const pixelCount = metadata.width * metadata.height;
      const bytesPerPixel = stats.size / pixelCount;
      const qualityScore = Math.min(bytesPerPixel * 10, 10); // Scale 0-10

      return {
        filename: path.basename(inputPath),
        size: stats.size,
        sizeFormatted: this.formatBytes(stats.size),
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        channels: metadata.channels,
        density: metadata.density,
        hasAlpha: metadata.hasAlpha,
        aspectRatio: parseFloat(aspectRatio.toFixed(2)),
        orientation,
        qualityScore: parseFloat(qualityScore.toFixed(1)),
        hasMetadata: !!(metadata.exif || metadata.icc || metadata.iptc || metadata.xmp),
        colorspace: metadata.space,
        created: stats.birthtime,
        modified: stats.mtime
      };

    } catch (error) {
      throw new Error(`Failed to analyze image: ${error.message}`);
    }
  }

  // ===== OPTIMIZATION STRATEGIES =====

  async getOptimizationStrategy(inputPath) {
    try {
      const analysis = await this.analyzeImage(inputPath);
      const strategy = {
        recommended: {},
        alternatives: []
      };

      // Determine best format
      if (analysis.hasAlpha) {
        strategy.recommended.format = 'webp';
        strategy.alternatives.push('png');
      } else {
        strategy.recommended.format = 'webp';
        strategy.alternatives.push('jpeg', 'avif');
      }

      // Determine quality
      if (analysis.qualityScore > 8) {
        strategy.recommended.quality = 85;
      } else if (analysis.qualityScore > 6) {
        strategy.recommended.quality = 75;
      } else {
        strategy.recommended.quality = 65;
      }

      // Determine if resizing is needed
      const maxDimension = Math.max(analysis.width, analysis.height);
      if (maxDimension > 2000) {
        strategy.recommended.maxDimension = 1600;
        strategy.recommended.resize = true;
      } else if (maxDimension > 1500) {
        strategy.recommended.maxDimension = 1200;
        strategy.recommended.resize = true;
      }

      // Determine progressive loading
      if (analysis.size > 500 * 1024) { // 500KB
        strategy.recommended.progressive = true;
      }

      // Estimate compression
      const estimatedCompression = this.estimateCompression(analysis, strategy.recommended);
      strategy.estimatedSavings = estimatedCompression;

      return strategy;

    } catch (error) {
      throw new Error(`Failed to determine optimization strategy: ${error.message}`);
    }
  }

  estimateCompression(analysis, options) {
    let estimatedRatio = 0;

    // Base compression by format
    switch (options.format) {
      case 'webp':
        estimatedRatio = 0.25; // 25% better than JPEG
        break;
      case 'avif':
        estimatedRatio = 0.5; // 50% better than JPEG
        break;
      case 'jpeg':
        estimatedRatio = 0.1;
        break;
      default:
        estimatedRatio = 0.15;
    }

    // Quality impact
    if (options.quality < 80) {
      estimatedRatio += 0.1;
    }

    // Resize impact
    if (options.resize && options.maxDimension) {
      const sizeFactor = (options.maxDimension * options.maxDimension) / 
                        (analysis.width * analysis.height);
      estimatedRatio += (1 - sizeFactor) * 0.5;
    }

    return Math.min(estimatedRatio, 0.8) * 100; // Cap at 80%
  }

  // ===== UTILITIES =====

  async validateImageFile(inputPath) {
    try {
      const stats = await fs.stat(inputPath);
      
      if (stats.size > this.maxFileSize) {
        throw new Error(`File too large: ${this.formatBytes(stats.size)} (max: ${this.formatBytes(this.maxFileSize)})`);
      }

      const ext = path.extname(inputPath).toLowerCase().substring(1);
      if (!this.supportedFormats.includes(ext)) {
        throw new Error(`Unsupported format: ${ext} (supported: ${this.supportedFormats.join(', ')})`);
      }

      // Try to read with Sharp to validate it's a valid image
      await sharp(inputPath).metadata();

    } catch (error) {
      if (error.message.includes('Input file is missing')) {
        throw new Error('Image file not found');
      }
      throw error;
    }
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Clean up old optimized files
  async cleanup(olderThanDays = 30) {
    try {
      const files = await fs.readdir(this.outputDir);
      const cutoffDate = new Date(Date.now() - (olderThanDays * 24 * 60 * 60 * 1000));
      
      let deletedCount = 0;
      let freedSpace = 0;

      for (const file of files) {
        const filePath = path.join(this.outputDir, file);
        const stats = await fs.stat(filePath);
        
        if (stats.mtime < cutoffDate) {
          freedSpace += stats.size;
          await fs.unlink(filePath);
          deletedCount++;
        }
      }

      console.log(`🧹 Cleanup complete: ${deletedCount} files deleted, ${this.formatBytes(freedSpace)} freed`);

      return {
        filesDeleted: deletedCount,
        spaceFreed: freedSpace,
        spaceFreedFormatted: this.formatBytes(freedSpace)
      };

    } catch (error) {
      console.error('Cleanup error:', error);
      throw new Error(`Failed to cleanup optimized images: ${error.message}`);
    }
  }
}

// Export singleton instance
const imageOptimizationService = new ImageOptimizationService();
module.exports = imageOptimizationService;



