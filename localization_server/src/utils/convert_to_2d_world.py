import numpy as np
import os
import json
from scipy.spatial.transform import Rotation


def quaternion_to_rotation_matrix(qx, qy, qz, qw):
    """Convert quaternion to rotation matrix"""
    r = Rotation.from_quat([qx, qy, qz, qw])
    return r.as_matrix()


def pose_world_to_camera_to_camera_to_world(qx, qy, qz, qw, tx, ty, tz):
    """
    Convert world-to-camera pose to camera-to-world pose
    
    Input: 
    - qx, qy, qz, qw: quaternion of world-to-camera rotation
    - tx, ty, tz: translation of world-to-camera
    
    Output:
    - R_cam_to_world: 3x3 rotation matrix from camera to world
    - t_cam_to_world: 3x1 translation vector from camera to world
    """
    # Get rotation matrix from world to camera
    R_world_to_cam = quaternion_to_rotation_matrix(qx, qy, qz, qw)
    t_world_to_cam = np.array([tx, ty, tz])
    
    # Invert the transformation to get camera-to-world
    R_cam_to_world = R_world_to_cam.T  # Transpose = inverse for rotation matrix
    t_cam_to_world = -R_cam_to_world @ t_world_to_cam
    
    return R_cam_to_world, t_cam_to_world


def extract_2d_pose(R_cam_to_world, t_cam_to_world):
    """
    Extract 2D pose (x, y, z, yaw) from 3D camera-to-world transformation
    
    Input:
    - R_cam_to_world: 3x3 rotation matrix
    - t_cam_to_world: 3x1 translation vector
    
    Output:
    - x, y, z: 3D position in world coordinates
    - yaw: rotation angle around Y axis in radians
    """
    # Extract position coordinates
    x = t_cam_to_world[0]
    y = t_cam_to_world[1]
    z = t_cam_to_world[2]
    
    # Extract yaw angle from rotation matrix
    # Yaw is rotation around Y axis, can be extracted from R[0,0] and R[2,0]
    # Negative sign to correct the direction
    yaw = np.arctan2(R_cam_to_world[0, 2], R_cam_to_world[0, 0])
    
    return x, y, z, yaw


def convert_poses_to_2d(result_file_path, output_file_path):
    """
    Convert poses from result.txt to 2D world coordinates
    
    Input:
    - result_file_path: path to result.txt file
    - output_file_path: path to output file
    """
    poses_2d = []
    
    with open(result_file_path, 'r') as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
                
            parts = line.split()
            if len(parts) != 8:
                continue
                
            image_name = parts[0]
            qw, qx, qy, qz = map(float, parts[1:5])
            tx, ty, tz = map(float, parts[5:8])
            
            # Convert to camera-to-world pose
            R_cam_to_world, t_cam_to_world = pose_world_to_camera_to_camera_to_world(
                qx, qy, qz, qw, tx, ty, tz
            )
            
            # Extract 2D pose
            x, y, z, yaw = extract_2d_pose(R_cam_to_world, t_cam_to_world)
            
            poses_2d.append({
                "id": image_name,
                "x": float(x),
                "y": float(y),
                "z": float(z),
                "yaw": float(yaw)
            })
    
    # Write to output file as JSON
    with open(output_file_path, 'w') as f:
        json.dump(poses_2d, f, indent=4)
    
    return poses_2d


def main():
    """Main function to convert poses"""
    # Path to result.txt file
    result_file = "/home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-eval/result.txt"
    
    # Output file path
    output_file = "/home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-eval/poses_2d.json"
    
    if not os.path.exists(result_file):
        print(f"Error: File {result_file} not found!")
        return
    
    print(f"Converting poses from {result_file} to 2D...")
    poses_2d = convert_poses_to_2d(result_file, output_file)
    
    print(f"Converted {len(poses_2d)} poses to 2D")
    print(f"Output saved to: {output_file}")
    
    # Print first few poses as example
    print("\nFirst 5 poses:")
    print("ID\t\t\tX\t\tY\t\tZ\t\tYaw(rad)")
    for i, pose in enumerate(poses_2d[:5]):
        print(f"{pose['id']}\t{pose['x']:.3f}\t\t{pose['y']:.3f}\t\t{pose['z']:.3f}\t\t{pose['yaw']:.3f}")


if __name__ == "__main__":
    main()