"""Schémas Pydantic V2"""
from pydantic import BaseModel, Field
from typing import List
import math

class TransactionInput(BaseModel):
    V1:float=Field(...); V2:float=Field(...); V3:float=Field(...); V4:float=Field(...)
    V5:float=Field(...); V6:float=Field(...); V7:float=Field(...); V8:float=Field(...)
    V9:float=Field(...); V10:float=Field(...); V11:float=Field(...); V12:float=Field(...)
    V13:float=Field(...); V14:float=Field(...); V15:float=Field(...); V16:float=Field(...)
    V17:float=Field(...); V18:float=Field(...); V19:float=Field(...); V20:float=Field(...)
    V21:float=Field(...); V22:float=Field(...); V23:float=Field(...); V24:float=Field(...)
    V25:float=Field(...); V26:float=Field(...); V27:float=Field(...); V28:float=Field(...)
    Time:  float = Field(..., ge=0)
    Amount:float = Field(..., ge=0)

    model_config = {"json_schema_extra": {"example": {
        "Time":406.0,"Amount":149.62,
        "V1":-1.3598,"V2":-0.0728,"V3":2.5363,"V4":1.3782,"V5":-0.3383,
        "V6":0.4624,"V7":0.2396,"V8":0.0987,"V9":0.3638,"V10":0.0908,
        "V11":-0.5516,"V12":-0.6178,"V13":-0.9914,"V14":-0.3112,"V15":1.4682,
        "V16":-0.4704,"V17":0.2076,"V18":0.0258,"V19":0.4040,"V20":0.2514,
        "V21":-0.0183,"V22":0.2778,"V23":-0.1105,"V24":0.0669,"V25":0.1285,
        "V26":-0.1892,"V27":0.1336,"V28":-0.0211}}}

    def to_features(self) -> dict:
        try:
            from app.predictor import AMOUNT_THRESHOLD_95
            threshold = AMOUNT_THRESHOLD_95
        except Exception:
            threshold = 220.0
        base = self.model_dump()
        base["hour_of_day"]    = (self.Time / 3600) % 24
        base["log_amount"]     = math.log1p(self.Amount)
        base["is_high_amount"] = 1 if self.Amount > threshold else 0
        base["is_night"]       = 1 if (base["hour_of_day"] >= 22 or base["hour_of_day"] <= 6) else 0
        return base

class BatchInput(BaseModel):
    transactions: List[TransactionInput] = Field(..., min_length=1, max_length=1000)
