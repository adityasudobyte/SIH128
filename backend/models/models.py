from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import declarative_base, relationship
from datetime import datetime

Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    
    user_id = Column(Integer, primary_key=True, index=True)
    role = Column(String, index=True)  # 'farmer', 'vet', 'officer'
    name = Column(String)
    contact = Column(String, unique=True, index=True)
    language = Column(String, default="English")
    status = Column(String, default="active")

class Location(Base):
    __tablename__ = "locations"
    
    village_id = Column(Integer, primary_key=True, index=True)
    village_name = Column(String, index=True)
    block = Column(String, index=True)
    district = Column(String, index=True)
    latitude = Column(Float)
    longitude = Column(Float)

class Herd(Base):
    __tablename__ = "herds"
    
    herd_id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.user_id"))
    location_id = Column(Integer, ForeignKey("locations.village_id"))
    species_summary = Column(String)
    size = Column(Integer)
    
    owner = relationship("User")
    location = relationship("Location")

class HealthReport(Base):
    __tablename__ = "health_reports"
    
    report_id = Column(Integer, primary_key=True, index=True)
    reporter_id = Column(Integer, ForeignKey("users.user_id"))
    herd_id = Column(Integer, ForeignKey("herds.herd_id"))
    symptoms = Column(Text)
    affected_count = Column(Integer)
    mortality = Column(Integer)
    date = Column(DateTime, default=datetime.utcnow)
    
    reporter = relationship("User")
    herd = relationship("Herd")