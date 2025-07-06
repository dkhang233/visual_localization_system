# Visual Positioning System

An visual positioning system using Computer Vision and Deep Learning to determine location based on camera images.


## Overview

Three main components:
- **Client**: Web interface for image capture & position display
- **ML Server**: Localization processing backend  
- **Simulate Client**: Performance evaluation tool

![Visual Positioning System Overview](assets/overview.png)

## Installation

### Prerequisites

- **Git**, **Node.js** >= 16.0.0, **Python** >= 3.8

### Quick Setup

```bash
# Clone repository
git clone --recursive https://github.com/phamdoantinh/SLAM_POSITIONING.git
cd visual-positioning

# Setup ML Server
cd ml_server
python -m venv .venv
.\.venv\Scripts\activate
pip install -r third_party/hloc/requirements.txt
pip install fastapi uvicorn python-multipart pillow

# Setup Client
cd ../client
npm install
```

## Usage

### Setup data



